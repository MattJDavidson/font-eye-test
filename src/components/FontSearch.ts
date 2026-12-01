import { Font, FONT_KINDS, fontLinks, FontKind, KIND_LABEL, kindOfFont } from "#domain/Font"
import { FontCatalog } from "#queries/FontCatalog"
import { Component, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { FontLinks } from "./Specimen.ts"

const MAX_RESULTS = 12
// Fontsource categories that aren't text faces.
const SKIPPED_CATEGORIES = new Set(["icons", "other"])

export const FontSearchMessage = UiSchema.TaggedEnum({
  UpdatedQuery: { value: Schema.String },
  ClickedAdd: { font: Font, kind: FontKind }
})

export const FontSearchEvents = UiSchema.TaggedEnum({ Picked: { font: Font, kind: FontKind } })

/** Families whose name contains the query, names that start with it first. */
export const matchFonts = (
  catalog: ReadonlyArray<Font>,
  query: string,
  limit = MAX_RESULTS
): ReadonlyArray<Font> => {
  const needle = query.trim().toLowerCase()
  if (needle.length === 0) return []
  return catalog
    .filter((font) => !SKIPPED_CATEGORIES.has(font.category) && font.family.toLowerCase().includes(needle))
    .sort((x, y) =>
      Number(!x.family.toLowerCase().startsWith(needle)) - Number(!y.family.toLowerCase().startsWith(needle)) ||
      x.family.localeCompare(y.family)
    )
    .slice(0, limit)
}

export const FontSearchNoDeps = Html.component({
  name: "FontSearch",
  props: Schema.Struct({ added: Schema.Array(Schema.String) }),
  model: Schema.Struct({ query: Schema.String }),
  message: FontSearchMessage,
  events: FontSearchEvents,
  queries: {
    // Fetched once someone starts typing, then cached.
    catalog: { query: FontCatalog, args: ({ model }) => (model.query.trim().length >= 2 ? {} : undefined) }
  }
}).make({
  init: () => ({ query: "" }),
  update: {
    UpdatedQuery: ($, { value }) => $.evolve({ query: value }),
    ClickedAdd: ($, { font, kind }) => $.evolve({ query: "" }).emit(FontSearchEvents.Picked({ font, kind }))
  },
  view: (h, model) =>
    h.div.class("search").children(
      h.label.class("search-label").attr("for", "font-search").children("Add a font"),
      h.input.attrs({
        id: "font-search",
        type: "search",
        placeholder: "Search Google Fonts and Fontsource, e.g. Lexend",
        autocomplete: "off",
        spellcheck: "false"
      })
        .value(model.query)
        .on("input", ({ value }) => FontSearchMessage.UpdatedQuery({ value })),
      model.query.trim().length >= 2 &&
        AsyncResult.match(h.queries.catalog, {
          onInitial: () => h.p.class("small muted").children("Loading the font catalogue…"),
          onFailure: () => h.p.class("small warn").children("Couldn't reach Fontsource. Check your connection and try again."),
          onSuccess: ({ value }) => {
            const found = matchFonts(value, model.query)
            if (found.length === 0) return h.p.class("small muted").children("No fonts match.")
            return h.ul.class("results").children(
              found.map((font) => {
                const added = h.props.added.includes(font.id)
                const suggested = kindOfFont(font)
                return h.li.class("result").children(
                  h.div.class("result-name").children(
                    h.strong(font.family),
                    h.span.class("small muted").children(` ${font.category} · ${font.license}`)
                  ),
                  FontLinks(h, fontLinks(font)),
                  h.div.class("result-add").children(
                    added
                      ? h.span.class("small muted").children("Added")
                      : FONT_KINDS.map((kind) =>
                        h.button.attr("type", "button")
                          .class("small-button", kind === suggested && "suggested")
                          .on("click", FontSearchMessage.ClickedAdd({ font, kind }))
                          .children(`+ ${KIND_LABEL[kind]}`)
                      )
                  )
                )
              })
            )
          }
        })
    )
})

export const FontSearch = FontSearchNoDeps.pipe(
  // HttpClient comes from the entry module.
  Component.provide(FontCatalog.layer)
)
