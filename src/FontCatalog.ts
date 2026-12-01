import { Font } from "#domain/Font"
import { Query } from "@effect/ui"
import { Effect, Schema } from "effect"
import { HttpClient, HttpClientResponse } from "effect/http"

export class CatalogUnavailable extends Schema.TaggedError<CatalogUnavailable>()("CatalogUnavailable", {}) {}

const Entry = Schema.Struct({
  id: Schema.String,
  family: Schema.String,
  type: Schema.String,
  weights: Schema.Array(Schema.Number),
  subsets: Schema.Array(Schema.String)
})

/** Every family Fontsource hosts that the samples can use: the Google Fonts library and more. No API key. */
export class FontCatalog extends Query.Service<FontCatalog>()("eye-test/FontCatalog", {
  success: Schema.Array(Font),
  error: CatalogUnavailable,
  staleTime: "1 hour"
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function*() {
      const client = (yield* HttpClient.HttpClient).pipe(HttpClient.filterStatusOk)
      return () =>
        client.get("https://api.fontsource.org/v1/fonts").pipe(
          Effect.flatMap(HttpClientResponse.schemaBodyJson(Schema.Array(Entry))),
          // Samples are Latin text in the regular weight, so only fonts with that file can be tested.
          Effect.map((entries) =>
            entries.flatMap(({ family, id, subsets, type, weights }) =>
              subsets.includes("latin") && weights.includes(400) ? [{ id, family, google: type === "google" }] : []
            )
          ),
          Effect.mapError(() => new CatalogUnavailable())
        )
    })
  )
}
