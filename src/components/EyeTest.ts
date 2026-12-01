import { Font, fontFile, Kind, KIND_LABEL } from "#domain/Font"
import { SAMPLES } from "#domain/Samples"
import { Choice, finish, nextPair, Pair, Pick } from "#domain/Tournament"
import { Command, UiSchema } from "@effect/ui"
import { Html, HtmlSubscription } from "@effect/ui/html"
import { Effect, Random, Schema } from "effect"
import { Sample } from "./Sample.ts"

export const Result = Schema.Struct({
  kind: Kind,
  /** Knockout finish, best first. Empty when fewer than two fonts loaded. */
  ranking: Schema.Array(Schema.Struct({
    font: Font,
    /** Pairs it was picked in, out of the pairs it was shown in. */
    wins: Schema.Number,
    shown: Schema.Number,
    /** The choice (from 1) that knocked it out, or null if it was never knocked out. */
    out: Schema.NullOr(Schema.Number)
  })),
  /** False when nothing beat the rest, such as when every answer was "about the same". */
  clear: Schema.Boolean,
  /** Fonts that didn't load, so weren't tested. */
  missing: Schema.Array(Font)
})
export type Result = typeof Result.Type

export const EyeTestMessage = UiSchema.TaggedEnum({
  CompletedLoadFonts: { order: Schema.Array(Schema.String) },
  CompletedShowPair: { pair: Pair },
  // From the buttons and the arrow keys.
  PickedSide: { pick: Pick },
  RequestedUndo: {}
})

export const EyeTestEvents = UiSchema.TaggedEnum({ Finished: { result: Result } })

/** Loads each font's regular weight under a private name, then shuffles the ones that loaded. */
export const LoadFonts = Command.make("LoadFonts", { args: { fonts: Schema.Array(Font) } }, ({ fonts }) =>
  Effect.forEach(
    fonts,
    (font) =>
      Effect.tryPromise(() => new FontFace(`fet-${font.id}`, `url(${fontFile(font)})`).load()).pipe(
        Effect.tap((face) => Effect.sync(() => document.fonts.add(face))),
        Effect.timeout("15 seconds"),
        Effect.match({ onFailure: () => [], onSuccess: () => [font.id] })
      ),
    { concurrency: 8 }
  ).pipe(
    Effect.flatMap((ids) => Random.shuffle(ids.flat())),
    Effect.map((order) => EyeTestMessage.CompletedLoadFonts({ order }))
  ))

/** Blanks the samples for a moment, then shows the pair with its sides at random. */
export const ShowPair = Command.make("ShowPair", { args: { pair: Pair } }, ({ pair: { left, right } }) =>
  Effect.sleep("250 millis").pipe(
    Effect.andThen(Random.nextBoolean),
    Effect.map((flip) => EyeTestMessage.CompletedShowPair({ pair: flip ? { left: right, right: left } : { left, right } }))
  ))

const EyeTestDef = Html.component({
  name: "EyeTest",
  /** `theme` names the colour scheme for monospace samples; both sides always share it. */
  props: Schema.Struct({ kind: Kind, fonts: Schema.Array(Font), theme: Schema.String }),
  model: Schema.Struct({
    /** Loaded font ids in shuffled order; null while loading. */
    order: Schema.NullOr(Schema.Array(Schema.String)),
    history: Schema.Array(Choice),
    /** Null while loading and during the pause between pairs. */
    current: Schema.NullOr(Pair)
  }),
  message: EyeTestMessage,
  events: EyeTestEvents
})

/** Shows the next pair, or reports the result when none is left. */
const next = EyeTestDef.update(($) => {
  const order = $.model.order ?? []
  const pair = nextPair(order, $.model.history)
  if (pair !== null) return $.evolve({ current: null }).run(ShowPair.make({ pair }))
  const { fonts, kind } = $.props
  const ranking = order.length < 2 ? [] : finish(order, $.model.history)
  const result = {
    kind,
    ranking: ranking.map(({ id, out, shown, wins }) => ({
      font: fonts.find((font) => font.id === id)!,
      wins,
      shown,
      out: out === null ? null : out + 1
    })),
    clear: ranking[0] !== undefined && ranking[0].out === null && ranking[0].wins > 0,
    missing: fonts.filter((font) => !order.includes(font.id))
  }
  return $.evolve({ current: null }).emit(EyeTestEvents.Finished({ result }))
})

const KEYS = [
  { key: "ArrowLeft", message: EyeTestMessage.PickedSide({ pick: "left" }) },
  { key: "ArrowRight", message: EyeTestMessage.PickedSide({ pick: "right" }) },
  { key: "ArrowDown", message: EyeTestMessage.PickedSide({ pick: "same" }) },
  { key: "u", message: EyeTestMessage.RequestedUndo() }
]

export const EyeTest = EyeTestDef.make({
  init: ($) => $.set({ order: null, history: [], current: null }).run(LoadFonts.make({ fonts: $.props.fonts })),
  update: {
    CompletedLoadFonts: ($, { order }) => $.combine(($) => $.evolve({ order }), next),
    CompletedShowPair: ($, { pair }) => $.evolve({ current: pair }),
    PickedSide: ($, { pick }) => {
      const { current } = $.model
      if (current === null) return $.model
      return $.combine(($) => $.evolve({ history: (history) => [...history, { ...current, pick }] }), next)
    },
    // Only while a pair is showing, so no ShowPair is still running.
    RequestedUndo: ($) => {
      const last = $.model.history.at(-1)
      if (last === undefined || $.model.current === null) return $.model
      return $.evolve({ history: (history) => history.slice(0, -1), current: { left: last.left, right: last.right } })
    }
  },
  subscriptions: ({ model }) => [model.current !== null && HtmlSubscription.shortcuts(KEYS)],
  view: (h, model) => {
    const { fonts, kind, theme } = h.props
    if (model.order === null) return h.p.class("hint").children(`Loading ${fonts.length} fonts…`)
    const choice = model.history.length
    const sample = SAMPLES[kind][choice % SAMPLES[kind].length]!
    const side = (pick: "left" | "right") => {
      const font = fonts.find((font) => font.id === model.current?.[pick])
      return h.figure.children(
        h.figcaption(pick === "left" ? "Left" : "Right"),
        Sample(h, sample, font, kind, theme),
        h.button.attr("type", "button").disabled(font === undefined)
          .on("click", EyeTestMessage.PickedSide({ pick }))
          .children("This one")
      )
    }
    return h.section.children(
      h.div.class("bar").children(
        h.p.class("hint").children(`${KIND_LABEL[kind]} · choice ${choice + 1}`),
        h.button.attr("type", "button").disabled(choice === 0 || model.current === null)
          .on("click", EyeTestMessage.RequestedUndo())
          .children("Undo")
      ),
      h.div.class("pair").children(side("left"), side("right")),
      h.div.class("bar center").children(
        h.button.attr("type", "button").disabled(model.current === null)
          .on("click", EyeTestMessage.PickedSide({ pick: "same" }))
          .children("About the same"),
        h.span.class("hint").children("← → choose · ↓ about the same · U undo")
      )
    )
  }
})
