import { type Font, type FontKind, fontStack } from "#domain/Font"
import type { Sample } from "#domain/Samples"
import type { Html } from "@effect/ui/html"

/** A sample set in one font. Size, line height and x-height come from CSS variables set by the caller. */
export const Specimen = <M>(h: Html.H<M>, sample: Sample, font: Font, kind: FontKind) =>
  h.div.class("specimen").style({ fontFamily: fontStack(font, kind) }).children(
    sample._tag === "Code"
      ? h.pre(sample.text)
      : sample.paragraphs.map((paragraph) =>
        h.p.children(paragraph.map((run) => (typeof run === "string" ? run : h.strong(run.strong))))
      )
  )

export const FontLinks = <M>(h: Html.H<M>, links: ReadonlyArray<{ readonly label: string; readonly href: string }>) =>
  h.span.class("links").children(
    links.map((link) =>
      h.a.attrs({ href: link.href, target: "_blank", rel: "noopener noreferrer" }).children(link.label)
    )
  )
