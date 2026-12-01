import { type Font, fontStack, type Kind } from "#domain/Font"
import { highlight } from "#domain/Highlight"
import { themeVars } from "#domain/Themes"
import type { Html } from "@effect/ui/html"

/** A sample set in one font. Monospace samples are highlighted in the chosen colour scheme. */
export const Sample = <M>(h: Html.H<M>, text: string, font: Font | undefined, kind: Kind, theme: string) =>
  kind === "mono"
    ? h.div.class("sample code").style({ fontFamily: font && fontStack(font, kind), ...themeVars(theme) }).children(
      font && highlight(text).map(([token, part]) => (token === null ? part : h.span.class(`t-${token}`).children(part)))
    )
    : h.div.class("sample").style({ fontFamily: font && fontStack(font, kind) }).children(font && text)
