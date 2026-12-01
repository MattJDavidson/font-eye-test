import { Schema } from "effect"
import { Font, FontKind } from "./Font.ts"
import { type Choice, champions, rank, replay } from "./Tournament.ts"

export const RankedFont = Schema.Struct({
  font: Font,
  score: Schema.Number,
  wins: Schema.Number,
  losses: Schema.Number,
  ties: Schema.Number,
  /** Still in the knockout when it ended. */
  champion: Schema.Boolean,
  /** Knocked out, then brought back by a re-check. */
  revived: Schema.Boolean
})
export type RankedFont = typeof RankedFont.Type

export const TestResult = Schema.Struct({
  kind: FontKind,
  ranking: Schema.Array(RankedFont),
  choices: Schema.Number,
  checks: Schema.Number,
  consistent: Schema.Number,
  /** Fonts that didn't load, so weren't tested. */
  missing: Schema.Array(Font)
})
export type TestResult = typeof TestResult.Type

export const resultOf = (
  kind: FontKind,
  fonts: ReadonlyArray<Font>,
  loaded: ReadonlyArray<string>,
  history: ReadonlyArray<Choice>
): TestResult => {
  const byId = new Map(fonts.map((font) => [font.id, font]))
  const ids = fonts.map((font) => font.id).filter((id) => loaded.includes(id))
  const standing = replay(ids, history)
  const leaders = champions(ids, history)
  return {
    kind,
    ranking: rank(ids, history).map((row) => ({
      font: byId.get(row.id)!,
      score: row.score,
      wins: row.wins,
      losses: row.losses,
      ties: row.ties,
      champion: leaders.includes(row.id),
      revived: standing.revived.has(row.id)
    })),
    choices: history.length,
    checks: standing.checks,
    consistent: standing.consistent,
    missing: fonts.filter((font) => !loaded.includes(font.id))
  }
}
