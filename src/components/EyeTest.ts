import { Font, FontKind, KIND_LABEL } from "#domain/Font"
import { SAMPLES } from "#domain/Samples"
import { Settings, specimenVars } from "#domain/Settings"
import { resultOf, TestResult } from "#domain/TestResult"
import { type Choice, Choice as ChoiceSchema, planNext, remaining, Side, Trial } from "#domain/Tournament"
import { FontLoader } from "#services/FontLoader"
import { Command, Component, UiSchema } from "@effect/ui"
import { Html, HtmlSubscription } from "@effect/ui/html"
import { Effect, Layer, Random, Schema } from "effect"
import { Specimen } from "./Specimen.ts"

export const EyeTestMessage = UiSchema.TaggedEnum({
  CompletedLoadFonts: { loaded: Schema.Array(Schema.String), failed: Schema.Array(Schema.String) },
  CompletedRollSeed: { seed: Schema.Number },
  // From the buttons and the arrow keys.
  PickedSide: { side: Side },
  RequestedUndo: {},
  CompletedWaitBeforeReveal: {}
})

export const EyeTestEvents = UiSchema.TaggedEnum({ Finished: { result: TestResult } })

const EyeTestModel = Schema.Struct({
  /** Ids of the fonts that loaded, once loading ends. */
  loaded: Schema.NullOr(Schema.Array(Schema.String)),
  seed: Schema.NullOr(Schema.Number),
  history: Schema.Array(ChoiceSchema),
  current: Schema.NullOr(Trial),
  /** Picks the sample, so consecutive pairs show different text. */
  turn: Schema.Number,
  /** False for a moment after each choice, so the next pair doesn't read as a change to the last. */
  revealed: Schema.Boolean
})
type EyeTestModel = typeof EyeTestModel.Type

export class LoadFonts extends Command.Service<LoadFonts>()("fonts/LoadFonts", {
  args: { fonts: Schema.Array(Font) },
  success: EyeTestMessage
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function*() {
      const loader = yield* FontLoader
      return ({ fonts }) =>
        loader.load(fonts).pipe(Effect.map((result) => EyeTestMessage.CompletedLoadFonts(result)))
    })
  )
}

export const RollSeed = Command.make(
  "RollSeed",
  { args: {} },
  () => Random.nextInt.pipe(Effect.map((seed) => EyeTestMessage.CompletedRollSeed({ seed })))
)

export const WaitBeforeReveal = Command.make(
  "WaitBeforeReveal",
  // A new pair replaces a timer still running for an earlier one, as after an undo.
  { args: {}, mode: "switch" },
  () => Effect.sleep("250 millis").pipe(Effect.as(EyeTestMessage.CompletedWaitBeforeReveal()))
)

const EyeTestDef = Html.component({
  name: "EyeTest",
  props: Schema.Struct({ kind: FontKind, fonts: Schema.Array(Font), settings: Settings }),
  model: EyeTestModel,
  message: EyeTestMessage,
  events: EyeTestEvents
})

const loadedIds = (fonts: ReadonlyArray<Font>, loaded: ReadonlyArray<string>) =>
  fonts.map((font) => font.id).filter((id) => loaded.includes(id))

/** Plans the next pair after `history`, or reports the result when the test is over. */
const advance = EyeTestDef.update(($) => {
  const { loaded, seed } = $.model
  if (loaded === null || seed === null) return $.model
  const ids = loadedIds($.props.fonts, loaded)
  const next = planNext(ids, $.model.history, seed)
  if (next.trial === null) {
    return $.evolve({ current: null, seed: next.seed }).emit(
      EyeTestEvents.Finished({ result: resultOf($.props.kind, $.props.fonts, loaded, $.model.history) })
    )
  }
  return $.evolve({ current: next.trial, seed: next.seed, turn: (turn) => turn + 1, revealed: false })
    .run(WaitBeforeReveal.make({}))
})

const SHORTCUTS = [
  { key: "ArrowLeft", message: EyeTestMessage.PickedSide({ side: "a" }) },
  { key: "ArrowRight", message: EyeTestMessage.PickedSide({ side: "b" }) },
  { key: "ArrowDown", message: EyeTestMessage.PickedSide({ side: "tie" }) },
  { key: " ", message: EyeTestMessage.PickedSide({ side: "tie" }) },
  { key: "u", message: EyeTestMessage.RequestedUndo() }
]

const eyeTestView = EyeTestDef.view((h, model: EyeTestModel) => {
  const { kind, fonts, settings } = h.props
  if (model.loaded === null || model.seed === null || model.current === null) {
    return h.p.class("muted").children(`Loading ${fonts.length} ${KIND_LABEL[kind].toLowerCase()} fonts…`)
  }
  const byId = new Map(fonts.map((font) => [font.id, font]))
  const samples = SAMPLES[kind]
  const sample = samples[model.turn % samples.length]!
  const ids = loadedIds(fonts, model.loaded)
  const done = model.history.length
  const left = remaining(ids, model.history)
  const panel = (font: Font, side: "a" | "b", wide: string, narrow: string) =>
    h.div.class("panel card").children(
      h.div.class("side").attrs({ "data-wide": wide, "data-narrow": narrow }),
      Specimen(h, sample, font, kind),
      h.button.class("choose").attr("type", "button").disabled(!model.revealed)
        .on("click", EyeTestMessage.PickedSide({ side }))
        .children(`${wide} is more comfortable`)
    )

  return h.div.class("eye-test").style(specimenVars(settings)).children(
    h.div.class("topbar").children(
      h.div.class("progress").children(
        h.div.children(
          h.strong(KIND_LABEL[kind]),
          h.span.class("muted").children(` · choice ${done + 1} · about ${left} to go`)
        ),
        h.div.class("track").children(
          h.div.class("fill").style({ width: `${Math.round((100 * done) / (done + left))}%` })
        )
      ),
      h.button.attr("type", "button").disabled(done === 0)
        .on("click", EyeTestMessage.RequestedUndo())
        .children("Undo")
    ),
    h.div.class("pair", !model.revealed && "blank").children(
      panel(byId.get(model.current.a)!, "a", "Left", "Top"),
      panel(byId.get(model.current.b)!, "b", "Right", "Bottom")
    ),
    h.div.class("tiebar").children(
      h.button.attr("type", "button").disabled(!model.revealed)
        .on("click", EyeTestMessage.PickedSide({ side: "tie" }))
        .children("About the same")
    ),
    h.p.class("keys small muted").children(
      h.kbd("←"), " left · ", h.kbd("→"), " right · ", h.kbd("↓"), " about the same · ", h.kbd("U"), " undo"
    )
  )
})

export const EyeTestNoDeps = EyeTestDef.make({
  init: ($) =>
    $.set({ loaded: null, seed: null, history: [], current: null, turn: 0, revealed: false })
      .run(LoadFonts.make({ fonts: $.props.fonts }))
      .run(RollSeed.make({})),
  update: {
    CompletedLoadFonts: ($, { loaded }) => $.combine(($) => $.evolve({ loaded }), advance),
    CompletedRollSeed: ($, { seed }) => $.combine(($) => $.evolve({ seed }), advance),
    PickedSide: ($, { side }) => {
      const { current } = $.model
      if (current === null || !$.model.revealed) return $.model
      const choice: Choice = { ...current, pick: side }
      return $.combine(($) => $.evolve({ history: (history) => [...history, choice] }), advance)
    },
    RequestedUndo: ($) => {
      const last = $.model.history.at(-1)
      if (last === undefined) return $.model
      const { pick: _pick, ...trial } = last
      return $.evolve({
        history: (history) => history.slice(0, -1),
        current: trial,
        turn: (turn) => Math.max(0, turn - 1),
        revealed: true
      })
    },
    CompletedWaitBeforeReveal: ($) => $.evolve({ revealed: true })
  },
  subscriptions: ({ model }) => [model.current !== null && HtmlSubscription.shortcuts(SHORTCUTS)],
  view: eyeTestView
})

export const EyeTest = EyeTestNoDeps.pipe(
  Component.provide(LoadFonts.layer.pipe(Layer.provide(FontLoader.layerBrowser)))
)
