import { Font, fontLinks, fontStack, Kind, KIND_LABEL, KINDS, STARTERS } from "#domain/Font"
import { SAMPLES } from "#domain/Samples"
import { DEFAULT_THEME, THEME_NAMES } from "#domain/Themes"
import { Command, Component, UiSchema } from "@effect/ui"
import { Html, HtmlCommand } from "@effect/ui/html"
import { Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { EyeTest, Result } from "./components/EyeTest.ts"
import { Sample } from "./components/Sample.ts"
import { FontCatalog } from "./FontCatalog.ts"

const AppModel = Schema.Struct({
  screen: Schema.Literals(["Setup", "Testing", "Results"]),
  kind: Kind,
  fonts: Schema.Struct({ sans: Schema.Array(Font), serif: Schema.Array(Font), mono: Schema.Array(Font) }),
  size: Schema.Number,
  /** Scale fonts so lowercase letters match in height; otherwise the bigger-looking font tends to win. */
  equalize: Schema.Boolean,
  /** Colour scheme for the monospace test. */
  theme: Schema.String,
  query: Schema.String,
  result: Schema.NullOr(Result)
})
type AppModel = typeof AppModel.Type

const AppMessage = UiSchema.TaggedEnum({
  PickedKind: { kind: Kind },
  UpdatedSize: { value: Schema.String },
  ToggledEqualize: { checked: Schema.Boolean },
  PickedTheme: { theme: Schema.String },
  UpdatedQuery: { value: Schema.String },
  ClickedAddFont: { font: Font },
  ClickedRemoveFont: { id: Schema.String },
  ClickedStart: {},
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

const ThemeSelect = Html.ref("ThemeSelect", "select")

/** The monospace colour scheme, on the setup screen and during the test. */
const ThemePicker = AppDef.fragment((h, model: AppModel) =>
  h.label.children(
    "Colours ",
    h.select.ref(ThemeSelect).on("change", ({ value }) => AppMessage.PickedTheme({ theme: value })).children(
      THEME_NAMES.map((name) => h.option.attr("value", name).selected(name === model.theme).children(name))
    )
  )
)

const Links = AppDef.fragment((h, font: Font) =>
  h.span.class("links").children(
    fontLinks(font).map(({ href, label }) => h.a.attrs({ href, target: "_blank", rel: "noopener" }).children(label))
  )
)

const Setup = AppDef.fragment((h, model: AppModel) => {
  const fonts = model.fonts[model.kind]
  const needle = model.query.trim().toLowerCase()
  return h.section.children(
    h.h1("Font eye test"),
    h.p.class("lede").children(
      "Like a sight test: two samples, no names. Pick the one that's easier to keep reading. A font is out after two losses, so every loser gets a second look. You see the names only at the end."
    ),
    h.div.class("bar").children(
      h.span.class("tabs").children(
        KINDS.map((kind) =>
          h.button.attrs({ type: "button", "aria-pressed": kind === model.kind ? "true" : "false" })
            .on("click", AppMessage.PickedKind({ kind }))
            .children(KIND_LABEL[kind])
        )
      ),
      h.label.children(
        "Size ",
        h.input.attrs({ type: "range", min: "14", max: "26" }).value(String(model.size))
          .on("input", ({ value }) => AppMessage.UpdatedSize({ value })),
        ` ${model.size}px`
      ),
      h.label.children(
        h.input.attr("type", "checkbox").checked(model.equalize)
          .on("change", ({ checked }) => AppMessage.ToggledEqualize({ checked })),
        " Equal x-height"
      ),
      model.kind === "mono" && ThemePicker(h, model),
      h.button.class("primary").attr("type", "button").disabled(fonts.length < 2)
        .on("click", AppMessage.ClickedStart())
        .children("Start")
    ),
    h.ul.class("rows").children(
      fonts.map((font) =>
        h.li(
          font.family,
          h.button.attrs({ type: "button", "aria-label": `Remove ${font.family}` })
            .on("click", AppMessage.ClickedRemoveFont({ id: font.id }))
            .children("×")
        )
      )
    ),
    h.input.attrs({
      type: "search",
      placeholder: "Add a font from Google Fonts or Fontsource",
      "aria-label": "Search fonts"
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
          return h.ul.class("rows").children(
            found.map((font) =>
              h.li(
                font.family,
                fonts.some((f) => f.id === font.id)
                  ? h.span.class("hint").children("Added")
                  : h.button.attr("type", "button").on("click", AppMessage.ClickedAddFont({ font })).children("Add")
              )
            )
          )
        }
      })
  )
})

type Placed = Result["ranking"][number]

const record = ({ out, shown, wins }: Placed) =>
  `Picked in ${wins} of ${shown} pairs, ${out === null ? "never knocked out" : `knocked out at choice ${out}`}.`

const Results = AppDef.fragment((h, result: Result, theme: string) => {
  const label = KIND_LABEL[result.kind].toLowerCase()
  const [winner, ...rest] = result.ranking
  const back = h.button.class("primary").attr("type", "button").on("click", AppMessage.ClickedBack()).children("Back")
  const missing = result.missing.length > 0 &&
    h.p.class("hint").children(`Not tested, because they didn't load: ${result.missing.map((p) => p.family).join(", ")}.`)
  if (winner === undefined) return h.section.children(h.h1("Not enough fonts loaded"), missing, back)

  // With a clear winner, the next two are runners-up; without one, the top three lasted longest.
  const shortlist = result.clear ? rest.slice(0, 2) : result.ranking.slice(0, 3)
  const earlier = result.ranking.slice(3)
  return h.section.children(
    h.p.class("eyebrow").children(result.clear ? `Your most comfortable ${label}` : KIND_LABEL[result.kind]),
    h.h1(result.clear ? winner.font.family : "No clear favourite"),
    h.p.class("lede").children(
      result.clear ? record(winner) : "No font clearly beat the rest, so any of the fonts that lasted longest will read well."
    ),
    result.clear &&
      h.div.class("winner").children(
        h.p.class("eyebrow").children(`${winner.font.family}, as you tested it`),
        Sample(h, SAMPLES[result.kind][0]!, winner.font, result.kind, theme),
        h.p.class("get").children(`Get ${winner.font.family}`, Links(h, winner.font))
      ),
    h.h2(result.clear ? "Runners-up" : "Lasted longest"),
    h.ol.class("rows").attr("start", result.clear ? "2" : "1").children(
      shortlist.map((placed) =>
        h.li(
          h.span.class("family").style({ fontFamily: fontStack(placed.font, result.kind) }).children(placed.font.family),
          h.span.class("hint").children(record(placed)),
          Links(h, placed.font)
        )
      )
    ),
    earlier.length > 0 &&
      h.p.class("earlier").children(
        h.strong("Knocked out earlier, in order: "),
        earlier.map((placed) => placed.font.family).join(", "),
        "."
      ),
    h.p.class("hint").children(
      "The order is how long each font lasted. A font is out after losing twice, so a font knocked out later did better."
    ),
    missing,
    back
  )
})

export const App = AppDef.make({
  init: () => ({ screen: "Setup", kind: "sans", fonts: STARTERS, size: 18, equalize: true, theme: DEFAULT_THEME, query: "", result: null }),
  update: {
    PickedKind: ($, { kind }) => $.evolve({ kind }),
    UpdatedSize: ($, { value }) => $.evolve({ size: (size) => Number(value) || size }),
    ToggledEqualize: ($, { checked }) => $.evolve({ equalize: checked }),
    // Give focus back to the page, so the arrow keys choose a side again instead of changing the scheme.
    PickedTheme: ($, { theme }) =>
      $.evolve({ theme }).run(HtmlCommand.Blur.make({ ref: ThemeSelect }).pipe(Command.asNoop)),
    UpdatedQuery: ($, { value }) => $.evolve({ query: value }),
    ClickedAddFont: ($, { font }) =>
      $.evolve({ query: "", fonts: (fonts) => ({ ...fonts, [$.model.kind]: [...fonts[$.model.kind], font] }) }),
    ClickedRemoveFont: ($, { id }) =>
      $.evolve({ fonts: (fonts) => ({ ...fonts, [$.model.kind]: fonts[$.model.kind].filter((f) => f.id !== id) }) }),
    ClickedStart: ($) => $.evolve({ screen: "Testing" }),
    FinishedEyeTest: ($, { result }) => $.evolve({ screen: "Results", result }),
    ClickedBack: ($) => $.evolve({ screen: "Setup" })
  },
  view: (h, model) =>
    h.main.style({ "--size": `${model.size}px`, "--adjust": model.equalize ? "0.52" : "none" }).children(
      model.screen === "Setup" && Setup(h, model),
      model.screen === "Testing" &&
        h.div.children(
          h.div.class("tools").children(
            model.kind === "mono" && ThemePicker(h, model),
            h.button.attr("type", "button").on("click", AppMessage.ClickedBack()).children("Quit")
          ),
          EyeTest(h, {
            props: { kind: model.kind, fonts: model.fonts[model.kind], theme: model.theme },
            onEmit: { Finished: ({ result }) => AppMessage.FinishedEyeTest({ result }) }
          })
        ),
      model.screen === "Results" && model.result !== null && Results(h, model.result, model.theme)
    )
}).pipe(Component.provide(FontCatalog.layer))
