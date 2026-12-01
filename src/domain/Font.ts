import { Schema } from "effect"

export const Kind = Schema.Literals(["sans", "serif", "mono"])
export type Kind = typeof Kind.Type

export const KINDS = Kind.literals

export const KIND_LABEL: Record<Kind, string> = { sans: "Sans serif", serif: "Serif", mono: "Monospace" }

/** A Fontsource family. Every one used here has a regular (400) Latin file. */
export const Font = Schema.Struct({ id: Schema.String, family: Schema.String, google: Schema.Boolean })
export type Font = typeof Font.Type

const google = (...families: Array<string>): Array<Font> =>
  families.map((family) => ({ id: family.toLowerCase().replace(/ /g, "-"), family, google: true }))

/** Where each test starts: screen-legible families from Google Fonts. */
export const STARTERS: Record<Kind, ReadonlyArray<Font>> = {
  sans: google(
    "Atkinson Hyperlegible Next", "Atkinson Hyperlegible", "IBM Plex Sans", "Source Sans 3", "Fira Sans", "Inter",
    "Lexend", "Noto Sans", "Open Sans", "Public Sans", "Andika", "Figtree"
  ),
  serif: google(
    "Literata", "Source Serif 4", "Newsreader", "IBM Plex Serif", "Merriweather", "Lora", "Crimson Pro", "Noto Serif",
    "PT Serif", "Spectral", "Libre Baskerville", "Gelasio"
  ),
  mono: google(
    "Atkinson Hyperlegible Mono", "JetBrains Mono", "Intel One Mono", "IBM Plex Mono", "Source Code Pro", "Fira Code",
    "B612 Mono", "Roboto Mono", "Red Hat Mono", "Inconsolata", "Geist Mono", "DM Mono"
  )
}

/** Fonts load under a private name, so a copy installed on the machine is never used instead. */
export const fontStack = (font: Font, kind: Kind) =>
  `"fet-${font.id}", ${kind === "mono" ? "monospace" : kind === "serif" ? "serif" : "sans-serif"}`

export const fontFile = (font: Font) =>
  `https://cdn.jsdelivr.net/fontsource/fonts/${font.id}@latest/latin-400-normal.woff2`

export const fontLinks = (font: Font) => [
  ...(font.google
    ? [
      { label: "Google Fonts", href: `https://fonts.google.com/specimen/${font.family.replace(/ /g, "+")}` },
      { label: "Bunny Fonts", href: `https://fonts.bunny.net/family/${font.id}` }
    ]
    : []),
  { label: "Fontsource", href: `https://fontsource.org/fonts/${font.id}` }
]
