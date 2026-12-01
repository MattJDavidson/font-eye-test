import { Font, fontLinks, fontStack, Kind, KIND_LABEL, KINDS, STARTERS } from "#domain/Font"
import { SAMPLES } from "#domain/Samples"
import { Component, Head, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { EyeTest, Result } from "./components/EyeTest.ts"
import { FontCatalog } from "./FontCatalog.ts"

const AppModel = Schema.Struct({
  screen: Schema.Literals(["Setup", "Testing", "Results"]),
  kind: Kind,
  fonts: Schema.Struct({ sans: Schema.Array(Font), serif: Schema.Array(Font), mono: Schema.Array(Font) }),
  size: Schema.Number,
  /** Scale fonts so lowercase letters match in height; otherwise the bigger-looking font tends to win. */
  equalize: Schema.Boolean,
  query: Schema.String,
  result: Schema.NullOr(Result)
})
type AppModel = typeof AppModel.Type

const AppMessage = UiSchema.TaggedEnum({
  UpdatedSize: { value: Schema.String },
  ToggledEqualize: { checked: Schema.Boolean },
  UpdatedQuery: { value: Schema.String },
  ClickedAddFont: { kind: Kind, font: Font },
  ClickedRemoveFont: { kind: Kind, id: Schema.String },
  ClickedStart: { kind: Kind },
  ClickedQuit: {},
  FinishedEyeTest: { result: Result },
  ClickedBack: {}
})

const AppDef = Html.component({
  name: "App",
  model: AppModel,
  message: AppMessage,
  queries: {
    // Fetched once someone starts typing, then cached.
    catalog: { query: FontCatalog, args: ({ model }) => (model.query.trim().length >= 2 ? {} : undefined) }
  }
})

const specimenVars = (model: AppModel) => ({
  "--size": `${model.size}px`,
  "--adjust": model.equalize ? "0.52" : "none"
})

const Links = AppDef.fragment((h, font: Font) =>
  h.span.class("links").children(
    fontLinks(font).map(({ href, label }) =>
      h.a.attrs({ href, target: "_blank", rel: "noopener noreferrer" }).children(label)
    )
  )
)

const Search = AppDef.fragment((h, model: AppModel) => {
  const needle = model.query.trim().toLowerCase()
  const added = new Set(KINDS.flatMap((kind) => model.fonts[kind].map((font) => font.id)))
  return h.div.class("search").children(
    h.input.attrs({
      type: "search",
      placeholder: "Add any font from Google Fonts or Fontsource",
      "aria-label": "Search fonts",
      autocomplete: "off",
      spellcheck: "false"
    })
      .value(model.query)
      .on("input", ({ value }) => AppMessage.UpdatedQuery({ value })),
    needle.length >= 2 &&
      AsyncResult.match(h.queries.catalog, {
        onInitial: () => h.p.class("hint").children("Loading the catalogue…"),
        onFailure: () => h.p.class("hint").children("Couldn't reach Fontsource."),
        onSuccess: ({ value }) => {
          const found = value.filter((font) => font.family.toLowerCase().includes(needle)).slice(0, 8)
          if (found.length === 0) return h.p.class("hint").children("No fonts match.")
          return h.ul.class("found").children(
            found.map((font) =>
              h.li(
                h.span.class("family").children(font.family),
                Links(h, font),
                h.span.class("add").children(
                  added.has(font.id)
                    ? h.span.class("hint").children("Added")
                    : KINDS.map((kind) =>
                      h.button.class("quiet").attr("type", "button")
                        .on("click", AppMessage.ClickedAddFont({ kind, font }))
                        .children(`+ ${KIND_LABEL[kind]}`)
                    )
                )
              )
            )
          )
        }
      })
  )
})

const Setup = AppDef.fragment((h, model: AppModel) =>
  h.section.class("setup").children(
    h.header.class("intro").children(
      h.h1("Font eye test"),
      h.p(
        "Like a sight test: two samples, no names, pick the one that's easier to keep reading. A font is out after two losses, so every loser gets a second look. You see the names only at the end."
      )
    ),
    h.div.class("controls").children(
      h.label.children(
        "Text size ",
        h.input.attrs({ type: "range", min: "14", max: "26", step: "1" })
          .value(String(model.size))
          .on("input", ({ value }) => AppMessage.UpdatedSize({ value })),
        h.output(`${model.size}px`)
      ),
      h.label.children(
        h.input.attr("type", "checkbox").checked(model.equalize)
          .on("change", ({ checked }) => AppMessage.ToggledEqualize({ checked })),
        " Equal x-height"
      )
    ),
    h.div.class("kinds").children(
      KINDS.map((kind) =>
        h.article.class("kind").children(
          h.header.children(
            h.h2(KIND_LABEL[kind]),
            h.button.class("primary").attr("type", "button").disabled(model.fonts[kind].length < 2)
              .on("click", AppMessage.ClickedStart({ kind }))
              .children("Start")
          ),
          h.ul.class("fonts").children(
            model.fonts[kind].map((font) =>
              h.li(
                font.family,
                h.button.class("remove").attrs({ type: "button", "aria-label": `Remove ${font.family}` })
                  .on("click", AppMessage.ClickedRemoveFont({ kind, id: font.id }))
                  .children("×")
              )
            )
          )
        )
      )
    ),
    Search(h, model)
  )
)

const Results = AppDef.fragment((h, model: AppModel, result: Result) => {
  const [winner, second] = result.ranking
  const tied = winner !== undefined && second !== undefined && winner.score - second.score < 1e-6
  const sample = SAMPLES[result.kind][0]!
  return h.section.class("results").style(specimenVars(model)).children(
    h.header.class("intro").children(
      h.p.class("eyebrow").children(`${KIND_LABEL[result.kind]} · ${result.choices} choices`),
      h.h1(winner === undefined ? "Not enough fonts loaded" : tied ? "No clear favourite" : winner.font.family)
    ),
    winner !== undefined && !tied &&
      h.div.class("winner").children(
        h.div.class("sample", result.kind === "mono" && "code")
          .style({ fontFamily: fontStack(winner.font, result.kind) })
          .children(sample.map((paragraph) => h.p(paragraph))),
        Links(h, winner.font)
      ),
    result.ranking.length > 0 &&
      h.ol.class("ranking").children(
        result.ranking.map((row) =>
          h.li(
            h.span.class("family").style({ fontFamily: fontStack(row.font, result.kind) }).children(row.font.family),
            h.span.class("bar").children(h.span.style({ width: `${Math.round(row.score * 100)}%` })),
            h.span.class("record").children(String(Math.round(row.score * 100))),
            Links(h, row.font)
          )
        )
      ),
    result.missing.length > 0 &&
      h.p.class("hint").children(`Not tested, because they didn't load: ${result.missing.map((f) => f.family).join(", ")}.`),
    h.button.class("primary").attr("type", "button").on("click", AppMessage.ClickedBack()).children("Back")
  )
})

const AppNoDeps = AppDef.make({
  init: () => ({
    screen: "Setup",
    kind: "sans",
    fonts: STARTERS,
    size: 18,
    equalize: true,
    query: "",
    result: null
  }),
  update: {
    UpdatedSize: ($, { value }) => $.evolve({ size: (size) => Number(value) || size }),
    ToggledEqualize: ($, { checked }) => $.evolve({ equalize: checked }),
    UpdatedQuery: ($, { value }) => $.evolve({ query: value }),
    ClickedAddFont: ($, { kind, font }) =>
      $.evolve({ query: "", fonts: (fonts) => ({ ...fonts, [kind]: [...fonts[kind], font] }) }),
    ClickedRemoveFont: ($, { kind, id }) =>
      $.evolve({ fonts: (fonts) => ({ ...fonts, [kind]: fonts[kind].filter((font) => font.id !== id) }) }),
    ClickedStart: ($, { kind }) => $.evolve({ screen: "Testing", kind }),
    ClickedQuit: ($) => $.evolve({ screen: "Setup" }),
    FinishedEyeTest: ($, { result }) => $.evolve({ screen: "Results", result }),
    ClickedBack: ($) => $.evolve({ screen: "Setup" })
  },
  head: ({ model }) => [Head.title(model.screen === "Testing" ? `${KIND_LABEL[model.kind]} · Font eye test` : "Font eye test")],
  view: (h, model) =>
    h.main.children(
      model.screen === "Setup" && Setup(h, model),
      model.screen === "Testing" &&
        h.div.class("run").style(specimenVars(model)).children(
          h.button.class("quiet quit").attr("type", "button").on("click", AppMessage.ClickedQuit()).children("Quit"),
          EyeTest(h, {
            props: { kind: model.kind, fonts: model.fonts[model.kind] },
            onEmit: { Finished: ({ result }) => AppMessage.FinishedEyeTest({ result }) }
          })
        ),
      model.screen === "Results" && model.result !== null && Results(h, model, model.result)
    )
})

export const App = AppNoDeps.pipe(Component.provide(FontCatalog.layer))
