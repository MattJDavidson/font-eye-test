import { Schema } from "effect"

export const Theme = Schema.Literals(["auto", "light", "dark"])
export type Theme = typeof Theme.Type

/** Fixed before a test starts, so every pair is seen the same way. */
export const Settings = Schema.Struct({
  size: Schema.Number,
  lineHeight: Schema.Number,
  /** Scale fonts so lowercase letters are the same height; otherwise the bigger-looking font tends to win. */
  equalXHeight: Schema.Boolean,
  theme: Theme
})
export type Settings = typeof Settings.Type

export const DEFAULT_SETTINGS: Settings = { size: 18, lineHeight: 1.55, equalXHeight: true, theme: "auto" }

/** CSS custom properties read by `.specimen` in styles.css. */
export const specimenVars = (settings: Settings) => ({
  "--size": `${settings.size}px`,
  "--lh": String(settings.lineHeight),
  "--adjust": settings.equalXHeight ? "0.52" : "none"
})
