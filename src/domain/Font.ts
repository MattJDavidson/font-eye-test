import { Schema } from "effect"

/** The three tests: each compares fonts of one kind. */
export const FontKind = Schema.Literals(["sans", "serif", "mono"])
export type FontKind = typeof FontKind.Type

export const FONT_KINDS: ReadonlyArray<FontKind> = FontKind.literals

export const KIND_LABEL: Readonly<Record<FontKind, string>> = {
  sans: "Sans serif",
  serif: "Serif",
  mono: "Monospace"
}

const KIND_FALLBACK: Readonly<Record<FontKind, string>> = {
  sans: "sans-serif",
  serif: "serif",
  mono: "monospace"
}

/** One family from the Fontsource catalogue, which includes every Google font. */
export const Font = Schema.Struct({
  id: Schema.String,
  family: Schema.String,
  category: Schema.String,
  type: Schema.String,
  weights: Schema.Array(Schema.Number),
  subset: Schema.String,
  license: Schema.String
})
export type Font = typeof Font.Type

/** The test a catalogue font joins by default. Fontsource files some monospace fonts as sans-serif. */
export const kindOfFont = (font: Font): FontKind =>
  font.category === "monospace" || /\bmono\b/i.test(font.family)
    ? "mono"
    : font.category === "serif"
    ? "serif"
    : "sans"

/** The family name a loaded font is registered under, so a locally installed copy is never used instead. */
export const loadedFamily = (font: Font): string => `fet-${font.id}`

export const fontStack = (font: Font, kind: FontKind): string =>
  `"${loadedFamily(font)}", ${KIND_FALLBACK[kind]}`

/** The regular weight and the heaviest weight from 600 up, if the family has one. */
export const weightsToLoad = (font: Font): ReadonlyArray<number> => {
  const regular = font.weights.includes(400)
    ? 400
    : font.weights.reduce((best, w) => Math.abs(w - 400) < Math.abs(best - 400) ? w : best, font.weights[0] ?? 400)
  const bold = font.weights.includes(700)
    ? 700
    : font.weights.filter((w) => w >= 600).sort((a, b) => a - b)[0]
  return bold === undefined || bold === regular ? [regular] : [regular, bold]
}

export const fileUrl = (font: Font, weight: number): string =>
  `https://cdn.jsdelivr.net/fontsource/fonts/${font.id}@latest/${font.subset}-${weight}-normal.woff2`

export interface FontLink {
  readonly label: string
  readonly href: string
}

/** Where to read about and download a font: Google Fonts and Bunny Fonts for Google families, Fontsource for all. */
export const fontLinks = (font: Font): ReadonlyArray<FontLink> => [
  ...(font.type === "google"
    ? [
      { label: "Google Fonts", href: `https://fonts.google.com/specimen/${font.family.replace(/ /g, "+")}` },
      { label: "Bunny Fonts", href: `https://fonts.bunny.net/family/${font.id}` }
    ]
    : []),
  { label: "Fontsource", href: `https://fontsource.org/fonts/${font.id}` }
]
