/**
 * A tiny highlighter for the monospace samples (Python, shell, logs, diffs,
 * JavaScript). Colour only: no bold or italic, which some families lack and
 * the browser would fake.
 */
export type TokenKind = "comment" | "keyword" | "string" | "number" | "fn" | "red"
export type Token = readonly [kind: TokenKind | null, text: string]

const RULES = new RegExp(
  [
    String.raw`(?<red>^-.*$|\bERROR\b)`,
    String.raw`(?<string>^\+.*$|"[^"\n]*"|'[^'\n]*')`,
    String.raw`(?<comment>#.*$|//.*$)`,
    String.raw`(?<keyword>\b(?:def|for|in|if|is|not|and|or|return|raise|const|let|export|true|false|None)\b|\bWARN\b)`,
    String.raw`(?<number>\b\d[\w.:-]*)`,
    String.raw`(?<fn>\b[A-Za-z_]\w*(?=\())`
  ].join("|"),
  "gm"
)

export const highlight = (code: string): ReadonlyArray<Token> => {
  const tokens: Array<Token> = []
  let at = 0
  for (const match of code.matchAll(RULES)) {
    const kind = Object.entries(match.groups ?? {}).find(([, text]) => text !== undefined)![0] as TokenKind
    if (match.index > at) tokens.push([null, code.slice(at, match.index)])
    tokens.push([kind, match[0]])
    at = match.index + match[0].length
  }
  if (at < code.length) tokens.push([null, code.slice(at)])
  return tokens
}
