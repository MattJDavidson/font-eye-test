import { Schema } from "effect"

/**
 * A double-elimination knockout: a font is out after two losses, so every
 * font that loses gets another look. "About the same" costs both half a loss.
 */

export const Pair = Schema.Struct({ left: Schema.String, right: Schema.String })
export type Pair = typeof Pair.Type

export const Pick = Schema.Literals(["left", "right", "same"])
export const Choice = Schema.Struct({ ...Pair.fields, pick: Pick })
export type Choice = typeof Choice.Type

export interface Entry {
  readonly id: string
  readonly shown: number
  readonly wins: number
  /** The choice that knocked it out, or null while it's still in. */
  readonly out: number | null
}

const replay = (order: ReadonlyArray<string>, history: ReadonlyArray<Choice>): Array<Entry> => {
  const entries = new Map(order.map((id) => [id, { id, shown: 0, wins: 0, losses: 0, out: null as number | null }]))
  history.forEach(({ left, right, pick }, turn) => {
    const l = entries.get(left)!
    const r = entries.get(right)!
    if (pick === "same") {
      l.losses += 0.5
      r.losses += 0.5
    } else {
      const [winner, loser] = pick === "left" ? [l, r] : [r, l]
      winner.wins++
      loser.losses++
    }
    for (const entry of [l, r]) {
      entry.shown++
      if (entry.losses >= 2 && entry.out === null) entry.out = turn
    }
  })
  return [...entries.values()]
}

/** The two least-shown fonts still in (ties keep `order`, shuffled once at the start), or null when the test is over. */
export const nextPair = (order: ReadonlyArray<string>, history: ReadonlyArray<Choice>): Pair | null => {
  const [left, right] = replay(order, history).filter((e) => e.out === null).sort((a, b) => a.shown - b.shown)
  return left && right ? { left: left.id, right: right.id } : null
}

/** Knockout finish: the font left in, then the rest from last out to first out. */
export const finish = (order: ReadonlyArray<string>, history: ReadonlyArray<Choice>): ReadonlyArray<Entry> =>
  replay(order, history).sort((a, b) => (b.out ?? Infinity) - (a.out ?? Infinity))
