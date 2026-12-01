import { Font } from "#domain/Font"
import { Query } from "@effect/ui"
import { Effect, Schema } from "effect"
import { HttpClient, HttpClientResponse } from "effect/http"

export class CatalogUnavailable extends Schema.TaggedError<CatalogUnavailable>()("CatalogUnavailable", {}) {}

// The fields of Fontsource's /v1/fonts list that the app reads.
const CatalogEntry = Schema.Struct({
  id: Schema.String,
  family: Schema.String,
  category: Schema.String,
  type: Schema.String,
  weights: Schema.Array(Schema.Number),
  subsets: Schema.Array(Schema.String),
  license: Schema.String
})

/** Every family Fontsource hosts: the whole Google Fonts library plus some others. No API key needed. */
export class FontCatalog extends Query.Service<FontCatalog>()("fonts/FontCatalog", {
  success: Schema.Array(Font),
  error: CatalogUnavailable,
  staleTime: "1 hour"
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function*() {
      const client = (yield* HttpClient.HttpClient).pipe(HttpClient.filterStatusOk)
      return () =>
        client.get("https://api.fontsource.org/v1/fonts").pipe(
          Effect.flatMap(HttpClientResponse.schemaBodyJson(Schema.Array(CatalogEntry))),
          // The samples are Latin text, so only fonts with a Latin subset can be tested.
          Effect.map((entries) =>
            entries.flatMap(({ subsets, ...entry }): Array<Font> =>
              subsets.includes("latin") ? [{ ...entry, subset: "latin" }] : []
            )
          ),
          Effect.mapError(() => new CatalogUnavailable())
        )
    })
  )
}
