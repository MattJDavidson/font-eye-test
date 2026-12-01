import { type Font, fileUrl, loadedFamily, weightsToLoad } from "#domain/Font"
import { Context, Effect, Layer } from "effect"

export interface LoadedFonts {
  readonly loaded: ReadonlyArray<string>
  readonly failed: ReadonlyArray<string>
}

/** Loads fonts into the document before a test starts, so no sample ever shows a fallback. */
export class FontLoader extends Context.Service<FontLoader, {
  readonly load: (fonts: ReadonlyArray<Font>) => Effect.Effect<LoadedFonts>
}>()("fonts/FontLoader") {
  /** Registers each family's files with the FontFace API under a private name. */
  static readonly layerBrowser = Layer.succeed(FontLoader)(FontLoader.of({
    load: (fonts) =>
      Effect.forEach(
        fonts,
        (font) =>
          Effect.forEach(weightsToLoad(font), (weight) =>
            Effect.tryPromise(() => {
              const face = new FontFace(loadedFamily(font), `url(${fileUrl(font, weight)})`, {
                weight: String(weight),
                style: "normal"
              })
              return face.load().then((loaded) => {
                document.fonts.add(loaded)
              })
            }), { concurrency: "unbounded", discard: true }).pipe(
              Effect.timeout("15 seconds"),
              Effect.match({ onFailure: () => ({ font, ok: false }), onSuccess: () => ({ font, ok: true }) })
            ),
        { concurrency: 8 }
      ).pipe(
        Effect.map((results) => ({
          loaded: results.filter((r) => r.ok).map((r) => r.font.id),
          failed: results.filter((r) => !r.ok).map((r) => r.font.id)
        }))
      )
  }))
}
