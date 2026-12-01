import { Font, fontFile, fontStack, Kind, KIND_LABEL } from "#domain/Font"
import { SAMPLES } from "#domain/Samples"
import { Choice, nextPairs, Pair, Pick, rank, remaining } from "#domain/Tournament"
import { Command, Component, UiSchema } from "@effect/ui"
import { Html, HtmlSubscription } from "@effect/ui/html"
import { Array, Effect, Random, Schema } from "effect"

export const Result = Schema.Struct({
  kind: Kind,
  /** Empty when fewer than two fonts loaded. */
  ranking: Schema.Array(Schema.Struct({ font: Font, score: Schema.Number })),
  choices: Schema.Number,
  /** Fonts that didn't load, so weren't tested. */
  missing: Schema.Array(Font)
})
export type Result = typeof Result.Type

export const EyeTestMessage = UiSchema.TaggedEnum({
  CompletedLoadFonts: { loaded: Schema.Array(Schema.String) },
  CompletedShowNextPair: { pair: Pair },
  // From the buttons and the arrow keys.
  PickedSide: { pick: Pick },
  RequestedUndo: {}
})

export const EyeTestEvents = UiSchema.TaggedEnum({ Finished: { result: Result } })

/** Registers each font's regular weight with the FontFace API and reports the ids that loaded. */
export class LoadFonts extends Command.Service<LoadFonts>()("eye-test/LoadFonts", {
  args: { fonts: Schema.Array(Font) },
  success: EyeTestMessage
}) {
  static readonly layer = this.toLayer(
    Effect.succeed(({ fonts }) =>
      Effect.forEach(
        fonts,
        (font) =>
          Effect.tryPromise(() => new FontFace(`fet-${font.id}`, `url(${fontFile(font)})`).load()).pipe(
            Effect.tap((face) => Effect.sync(() => document.fonts.add(face))),
            Effect.timeout("15 seconds"),
            Effect.match({ onFailure: () => [], onSuccess: () => [font.id] })
          ),
        { concurrency: 8 }
      ).pipe(Effect.map((ids) => EyeTestMessage.CompletedLoadFonts({ loaded: ids.flat() })))
    )
  )
}

/** Blanks the samples for a moment, then shows one of the fairest pairs with random sides. */
export const ShowNextPair = Command.make(
  "ShowNextPair",
  { args: { pairs: Schema.Array(Pair) } },
  ({ pairs }) =>
    Effect.gen(function*() {
      yield* Effect.sleep("250 millis")
      const [{ left, right }] = yield* Random.shuffle(pairs)
      const pair = (yield* Random.nextBoolean) ? { left, right } : { left: right, right: left }
      return EyeTestMessage.CompletedShowNextPair({ pair })
    })
)

const EyeTestDef = Html.component({
  name: "EyeTest",
  props: Schema.Struct({ kind: Kind, fonts: Schema.Array(Font) }),
  model: Schema.Struct({
    loaded: Schema.NullOr(Schema.Array(Schema.String)),
    history: Schema.Array(Choice),
    /** Null while loading and during the pause between pairs. */
    current: Schema.NullOr(Pair)
  }),
  message: EyeTestMessage,
  events: EyeTestEvents
})

/** Shows the next pair, or reports the result when none is left. */
const next = EyeTestDef.update(($) => {
  const { fonts, kind } = $.props
  const loaded = $.model.loaded ?? []
  const ids = fonts.map((font) => font.id).filter((id) => loaded.includes(id))
  const pairs = nextPairs(ids, $.model.history)
  if (Array.isReadonlyArrayNonEmpty(pairs)) return $.evolve({ current: null }).run(ShowNextPair.make({ pairs }))
  const byId = new Map(fonts.map((font) => [font.id, font]))
  const ranking = ids.length < 2 ? [] : rank(ids, $.model.history).map(({ id, score }) => ({ font: byId.get(id)!, score }))
  const missing = fonts.filter((font) => !loaded.includes(font.id))
  return $.evolve({ current: null }).emit(
    EyeTestEvents.Finished({ result: { kind, ranking, choices: $.model.history.length, missing } })
  )
})

const KEYS = [
  { key: "ArrowLeft", message: EyeTestMessage.PickedSide({ pick: "left" }) },
  { key: "ArrowRight", message: EyeTestMessage.PickedSide({ pick: "right" }) },
  { key: "ArrowDown", message: EyeTestMessage.PickedSide({ pick: "same" }) },
  { key: "u", message: EyeTestMessage.RequestedUndo() }
]

export const EyeTestNoDeps = EyeTestDef.make({
  init: ($) => $.set({ loaded: null, history: [], current: null }).run(LoadFonts.make({ fonts: $.props.fonts })),
  update: {
    CompletedLoadFonts: ($, { loaded }) => $.combine(($) => $.evolve({ loaded }), next),
    CompletedShowNextPair: ($, { pair }) => $.evolve({ current: pair }),
    PickedSide: ($, { pick }) => {
      const { current } = $.model
      if (current === null) return $.model
      return $.combine(($) => $.evolve({ history: (history) => [...history, { ...current, pick }] }), next)
    },
    // Only while a pair is showing, so no ShowNextPair is still running.
    RequestedUndo: ($) => {
      const last = $.model.history.at(-1)
      if (last === undefined || $.model.current === null) return $.model
      return $.evolve({ history: (history) => history.slice(0, -1), current: { left: last.left, right: last.right } })
    }
  },
  subscriptions: ({ model }) => [model.current !== null && HtmlSubscription.shortcuts(KEYS)],
  view: (h, model) => {
    const { fonts, kind } = h.props
    if (model.loaded === null) return h.p.class("status").children(`Loading ${fonts.length} fonts…`)
    const done = model.history.length
    const total = done + remaining(model.loaded, model.history) + 1
    const sample = SAMPLES[kind][done % SAMPLES[kind].length]!
    const byId = new Map(fonts.map((font) => [font.id, font]))
    const side = (pick: "left" | "right", label: string) => {
      const id = model.current?.[pick]
      const font = id === undefined ? undefined : byId.get(id)
      return h.figure.class("side").children(
        h.figcaption(label),
        h.div.class("sample", kind === "mono" && "code")
          .style({ fontFamily: font && fontStack(font, kind) })
          .children(font && sample.map((paragraph) => h.p(paragraph))),
        h.button.attr("type", "button").disabled(font === undefined)
          .on("click", EyeTestMessage.PickedSide({ pick }))
          .children("This one")
      )
    }
    return h.section.class("test").children(
      h.header.class("test-head").children(
        h.p(`${KIND_LABEL[kind]} · choice ${done + 1} of about ${total}`),
        h.button.class("quiet").attr("type", "button").disabled(done === 0 || model.current === null)
          .on("click", EyeTestMessage.RequestedUndo())
          .children("Undo")
      ),
      h.div.class("meter").children(h.div.style({ width: `${(100 * done) / total}%` })),
      h.div.class("pair", model.current === null && "waiting").children(side("left", "Left"), side("right", "Right")),
      h.div.class("same").children(
        h.button.class("quiet").attr("type", "button").disabled(model.current === null)
          .on("click", EyeTestMessage.PickedSide({ pick: "same" }))
          .children("About the same")
      ),
      h.p.class("keys").children(h.kbd("←"), " ", h.kbd("→"), " choose · ", h.kbd("↓"), " about the same · ", h.kbd("U"), " undo")
    )
  }
})

export const EyeTest = EyeTestNoDeps.pipe(Component.provide(LoadFonts.layer))
