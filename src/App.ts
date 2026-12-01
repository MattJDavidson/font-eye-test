import { CURATED } from "#domain/Curated"
import { Font, FONT_KINDS, fontLinks, FontKind, KIND_LABEL } from "#domain/Font"
import { SAMPLES } from "#domain/Samples"
import { DEFAULT_SETTINGS, Settings, specimenVars, Theme } from "#domain/Settings"
import { type TestResult, TestResult as TestResultSchema } from "#domain/TestResult"
import { Head, UiSchema, UiStruct } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { EyeTest } from "./components/EyeTest.ts"
import { FontSearch } from "./components/FontSearch.ts"
import { FontLinks, Specimen } from "./components/Specimen.ts"

const Stage = Schema.Literals(["Setup", "Testing", "Results"])
const Selection = Schema.Literals(["all", "sans", "serif", "mono"])
type Selection = typeof Selection.Type

const FontsByKind = Schema.Struct({ sans: Schema.Array(Font), serif: Schema.Array(Font), mono: Schema.Array(Font) })

export const AppModel = Schema.Struct({
  stage: Stage,
  settings: Settings,
  selection: Selection,
  fonts: FontsByKind,
  /** Tests still to run after the current one. */
  queue: Schema.Array(FontKind),
  testing: Schema.NullOr(FontKind),
  /** Bumped on every start, so a restarted test mounts fresh. */
  run: Schema.Number,
  results: Schema.Array(TestResultSchema)
})
export type AppModel = typeof AppModel.Type

export const AppMessage = UiSchema.TaggedEnum({
  PickedSelection: { selection: Selection },
  UpdatedSize: { value: Schema.String },
  UpdatedLineHeight: { value: Schema.String },
  ToggledEqualXHeight: { checked: Schema.Boolean },
  PickedTheme: { theme: Theme },
  ClickedRemoveFont: { kind: FontKind, id: Schema.String },
  PickedFontSearchResult: { font: Font, kind: FontKind },
  ClickedStart: {},
  ClickedQuitTest: {},
  FinishedEyeTest: { result: TestResultSchema },
  ClickedNextTest: {},
  ClickedBackToSetup: {}
})

const MIN_FONTS = 2

const kindsOf = (selection: Selection): ReadonlyArray<FontKind> => (selection === "all" ? FONT_KINDS : [selection])

const canStart = (model: AppModel) => kindsOf(model.selection).every((kind) => model.fonts[kind].length >= MIN_FONTS)

const AppDef = Html.component({ name: "App", model: AppModel, message: AppMessage })

const Segmented = <A extends string>(
  h: Html.H<typeof AppMessage.Type>,
  label: string,
  options: ReadonlyArray<readonly [A, string]>,
  value: A,
  onPick: (value: A) => typeof AppMessage.Type
) =>
  h.span.class("seg").attrs({ role: "group", "aria-label": label }).children(
    options.map(([option, text]) =>
      h.button.attrs({ type: "button", "aria-pressed": option === value ? "true" : "false" })
        .on("click", onPick(option))
        .children(text)
    )
  )

const SetupView = AppDef.fragment((h, model: AppModel) => {
  const { settings } = model
  const added = FONT_KINDS.flatMap((kind) => model.fonts[kind].map((font) => font.id))
  return h.section.children(
    h.h1("Font eye test"),
    h.p.class("muted").children(
      "Like a sight test at the optician: two samples, one choice, no names. You see which font won only when a test ends."
    ),
    h.div.class("setup").children(
      h.div.class("card").children(
        h.div.class("row").children(
          h.span.class("lbl").children("Test"),
          Segmented(h, "Which test", [["all", "All three"], ["sans", "Sans"], ["serif", "Serif"], ["mono", "Mono"]], model.selection, (selection) =>
            AppMessage.PickedSelection({ selection }))
        ),
        h.div.class("row").children(
          h.label.class("lbl").attr("for", "size").children("Text size"),
          h.input.attrs({ id: "size", type: "range", min: "14", max: "26", step: "1" })
            .value(String(settings.size))
            .on("input", ({ value }) => AppMessage.UpdatedSize({ value })),
          h.output(`${settings.size}px`),
          h.span.class("small muted").children("Use the size you normally read at.")
        ),
        h.div.class("row").children(
          h.label.class("lbl").attr("for", "line-height").children("Line height"),
          h.input.attrs({ id: "line-height", type: "range", min: "1.2", max: "1.9", step: "0.05" })
            .value(String(settings.lineHeight))
            .on("input", ({ value }) => AppMessage.UpdatedLineHeight({ value })),
          h.output(settings.lineHeight.toFixed(2))
        ),
        h.div.class("row").children(
          h.span.class("lbl").children("Theme"),
          Segmented(h, "Theme", [["auto", "Auto"], ["light", "Light"], ["dark", "Dark"]], settings.theme, (theme) =>
            AppMessage.PickedTheme({ theme })),
          h.span.class("small muted").children("Test in the theme you use most.")
        ),
        h.div.class("row").children(
          h.label.children(
            h.input.attr("type", "checkbox").checked(settings.equalXHeight)
              .on("change", ({ checked }) => AppMessage.ToggledEqualXHeight({ checked })),
            " Scale fonts so lowercase letters are the same height"
          )
        ),
        h.p.class("small muted").children(
          "Recommended. Without it, you tend to pick whichever font is drawn bigger, not the one that's easier to read."
        ),
        h.div.class("row").children(
          h.button.class("primary").attr("type", "button").disabled(!canStart(model))
            .on("click", AppMessage.ClickedStart())
            .children("Start test"),
          !canStart(model) && h.span.class("small warn").children(`Each test needs at least ${MIN_FONTS} fonts.`)
        )
      ),
      h.div.class("card small").children(
        h.h2.class("flush").children("How it avoids bias"),
        h.ol.class("method").children(
          h.li("Font names stay hidden and left or right is random every time."),
          h.li("Both sides show the same text at the same size, weight and colour, with lowercase letters scaled to the same height."),
          h.li("A font is out only after it loses twice, so every losing font gets at least one more look."),
          h.li("About every fifth choice repeats an earlier pair with the sides swapped, to check you choose the same way. If you now prefer a knocked-out font, it comes back once."),
          h.li("At the end, the top four fonts each meet once more in a short playoff."),
          h.li("The final ranking combines every choice you made, not just who won the last round.")
        ),
        h.p(
          "Choose what feels ",
          h.strong("comfortable to keep reading"),
          ", not what looks more stylish. Go with your first impression, and pick “About the same” when you can't tell."
        )
      )
    ),
    h.h2("Fonts in each test"),
    h.div.class("kinds").children(
      FONT_KINDS.map((kind) =>
        h.div.class("card").children(
          h.h3.class("flush").children(`${KIND_LABEL[kind]} (${model.fonts[kind].length})`),
          h.ul.class("chips").children(
            model.fonts[kind].map((font) =>
              h.li.class("chip").children(
                font.family,
                h.button.attrs({ type: "button", "aria-label": `Remove ${font.family}` })
                  .on("click", AppMessage.ClickedRemoveFont({ kind, id: font.id }))
                  .children("×")
              )
            )
          )
        )
      )
    ),
    h.div.class("card").children(
      FontSearch(h, {
        props: { added },
        onEmit: { Picked: ({ font, kind }) => AppMessage.PickedFontSearchResult({ font, kind }) }
      })
    )
  )
})

const percent = (n: number) => `${Math.round(n * 100)}`

const ResultNavigation = AppDef.fragment((h, model: AppModel) =>
  h.div.class("row").children(
    model.queue.length > 0 &&
      h.button.class("primary").attr("type", "button").on("click", AppMessage.ClickedNextTest())
        .children(`Next: ${KIND_LABEL[model.queue[0]!]}`),
    h.button.attr("type", "button").on("click", AppMessage.ClickedBackToSetup()).children("Back to start")
  )
)

const ResultView = AppDef.fragment((h, model: AppModel, result: TestResult) => {
  const [first, second] = result.ranking
  if (first === undefined || second === undefined) {
    return h.section.children(
      h.h1(`${KIND_LABEL[result.kind]}: not enough fonts loaded`),
      h.p("Fewer than two fonts loaded, so there was nothing to compare. Check your connection and try again."),
      result.missing.length > 0 && h.p.class("small muted").children(`Didn't load: ${result.missing.map((f) => f.family).join(", ")}.`),
      ResultNavigation(h, model)
    )
  }
  const leaders = result.ranking.filter((row) => row.champion).map((row) => row.font.family)
  const consistency = result.checks > 0 ? result.consistent / result.checks : null
  const max = Math.max(...result.ranking.map((row) => row.score))
  const sample = SAMPLES[result.kind][0]!
  return h.section.children(
    h.h1(`${KIND_LABEL[result.kind]}: ${first.font.family}`),
    h.p(
      `${leaders.length > 1 ? `${leaders.join(" and ")} finished level` : `${leaders[0]} won the knockout`} after ${result.choices} choices. ${result.ranking.length} fonts took part.`
    ),
    consistency !== null &&
      (consistency >= 0.75
        ? h.p.class("note ok").children(
          `You chose the same way in ${result.consistent} of ${result.checks} re-checks (${percent(consistency)}%), so these preferences look reliable.`
        )
        : h.p.class("note").children(
          `You chose the same way in only ${result.consistent} of ${result.checks} re-checks (${percent(consistency)}%). The top fonts are too close for the order to be reliable: treat the top three as equally good, or take the test again another day.`
        )),
    first.score - second.score < 0.06 &&
      h.p.class("note").children(`${first.font.family} and ${second.font.family} scored almost the same. Either is a sound choice.`),
    result.missing.length > 0 &&
      h.p.class("small muted").children(`Left out because they didn't load: ${result.missing.map((f) => f.family).join(", ")}.`),
    h.h2("Your top three, named"),
    h.div.class("top3").style(specimenVars(model.settings)).children(
      result.ranking.slice(0, 3).map((row, i) =>
        h.div.class("card").children(
          h.div.class("name").children(`${i + 1}. ${row.font.family}`),
          FontLinks(h, fontLinks(row.font)),
          Specimen(h, sample, row.font, result.kind)
        )
      )
    ),
    h.h2("Full ranking"),
    h.div.class("card scroll").children(
      h.table.children(
        h.thead(h.tr(h.th("#"), h.th("Font"), h.th("Score"), h.th.class("barcell"), h.th("W / L / T"), h.th("Get it"))),
        h.tbody.children(
          result.ranking.map((row, i) =>
            h.tr(
              h.td.class("num").children(String(i + 1)),
              h.td.children(
                row.font.family,
                row.champion && " ★",
                row.revived && h.span.class("tag").children("came back")
              ),
              h.td.class("num").children(percent(row.score)),
              h.td.class("barcell").children(h.div.class("bar").style({ width: `${((100 * row.score) / max).toFixed(1)}%` })),
              h.td.class("num").children(`${row.wins} / ${row.losses} / ${row.ties}`),
              h.td.children(FontLinks(h, fontLinks(row.font)))
            )
          )
        )
      )
    ),
    h.p.class("small muted").children(
      "Score: estimated chance of beating an average font in this test, from all your choices (Bradley–Terry model). W / L / T counts wins, losses and “about the same”."
    ),
    ResultNavigation(h, model)
  )
})

const startTest = (model: AppModel, kind: FontKind, queue: ReadonlyArray<FontKind>): AppModel =>
  UiStruct.evolve(model, { stage: "Testing", testing: kind, queue, run: (run) => run + 1 })

const clamp = (value: number, min: number, max: number, fallback: number) =>
  Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback

export const App = AppDef.make({
  init: () => ({
    stage: "Setup",
    settings: DEFAULT_SETTINGS,
    selection: "all",
    fonts: CURATED,
    queue: [],
    testing: null,
    run: 0,
    results: []
  }),
  update: {
    PickedSelection: ($, { selection }) => $.evolve({ selection }),
    UpdatedSize: ($, { value }) =>
      $.evolve({ settings: UiStruct.evolve({ size: (size) => clamp(Number(value), 14, 26, size) }) }),
    UpdatedLineHeight: ($, { value }) =>
      $.evolve({ settings: UiStruct.evolve({ lineHeight: (lh) => clamp(Number(value), 1.2, 1.9, lh) }) }),
    ToggledEqualXHeight: ($, { checked }) => $.evolve({ settings: UiStruct.evolve({ equalXHeight: checked }) }),
    PickedTheme: ($, { theme }) => $.evolve({ settings: UiStruct.evolve({ theme }) }),
    ClickedRemoveFont: ($, { kind, id }) =>
      $.evolve({ fonts: UiStruct.evolve({ [kind]: (fonts: ReadonlyArray<Font>) => fonts.filter((f) => f.id !== id) }) }),
    PickedFontSearchResult: ($, { font, kind }) =>
      $.model.fonts[kind].some((f) => f.id === font.id)
        ? $.model
        : $.evolve({ fonts: (fonts) => ({ ...fonts, [kind]: [...fonts[kind], font] }) }),
    ClickedStart: ($) => {
      const [kind, ...queue] = kindsOf($.model.selection)
      return kind === undefined || !canStart($.model) ? $.model : startTest($.model, kind, queue)
    },
    ClickedQuitTest: ($) => $.evolve({ stage: "Setup", testing: null, queue: [] }),
    FinishedEyeTest: ($, { result }) =>
      $.evolve({ stage: "Results", testing: null, results: (results) => [...results, result] }),
    ClickedNextTest: ($) => {
      const [kind, ...queue] = $.model.queue
      return kind === undefined ? $.model : startTest($.model, kind, queue)
    },
    ClickedBackToSetup: ($) => $.evolve({ stage: "Setup", queue: [] })
  },
  head: ({ model }) => [
    Head.title(model.stage === "Testing" && model.testing !== null ? `${KIND_LABEL[model.testing]} test · Font eye test` : "Font eye test")
  ],
  view: (h, model) =>
    h.div.class("app").attr("data-theme", model.settings.theme).children(
      h.main.children(
        model.stage === "Setup" && SetupView(h, model),
        model.stage === "Testing" && model.testing !== null &&
          h.section.children(
            h.div.class("quit").children(
              h.button.attr("type", "button").on("click", AppMessage.ClickedQuitTest()).children("Quit test")
            ),
            EyeTest(h, {
              key: `${model.testing}-${model.run}`,
              props: { kind: model.testing, fonts: model.fonts[model.testing], settings: model.settings },
              onEmit: { Finished: ({ result }) => AppMessage.FinishedEyeTest({ result }) }
            })
          ),
        model.stage === "Results" && model.results.length > 0 && ResultView(h, model, model.results.at(-1)!)
      )
    )
})
