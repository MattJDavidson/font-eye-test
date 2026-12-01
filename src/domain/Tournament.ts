import { Schema } from "effect"

/**
 * A double-elimination knockout. A font is out after two losses, so every
 * font that loses gets at least one more look. "About the same" costs both
 * fonts half a loss, which keeps the test finite. The ranking is a
 * Bradley–Terry fit over every choice, not the knockout order.
 */

export const Pair = Schema.Struct({ left: Schema.String, right: Schema.String })
export type Pair = typeof Pair.Type

export const Pick = Schema.Literals(["left", "right", "same"])
export type Pick = typeof Pick.Type

export const Choice = Schema.Struct({ ...Pair.fields, pick: Pick })
export type Choice = typeof Choice.Type

const lossesOf = (history: ReadonlyArray<Choice>) => {
  const losses = new Map<string, number>()
  const add = (id: string, n: number) => losses.set(id, (losses.get(id) ?? 0) + n)
  for (const { left, right, pick } of history) {
    if (pick === "same") {
      add(left, 0.5)
      add(right, 0.5)
    } else add(pick === "left" ? right : left, 1)
  }
  return losses
}

/** Fonts still in the knockout. */
export const standing = (ids: ReadonlyArray<string>, history: ReadonlyArray<Choice>) => {
  const losses = lossesOf(history)
  return ids.filter((id) => (losses.get(id) ?? 0) < 2)
}

/** A rough count of the choices left, for the progress bar. */
export const remaining = (ids: ReadonlyArray<string>, history: ReadonlyArray<Choice>) => {
  const losses = lossesOf(history)
  const lives = standing(ids, history).reduce((n, id) => n + 2 - (losses.get(id) ?? 0), 0)
  return Math.max(0, Math.ceil(lives - 2))
}

/**
 * The fairest next pairs among the fonts still in: fonts that haven't met,
 * with similar records, seen least so far. The caller picks one at random and
 * shuffles its sides. Empty when the test is over.
 */
export const nextPairs = (ids: ReadonlyArray<string>, history: ReadonlyArray<Choice>): ReadonlyArray<Pair> => {
  const active = standing(ids, history)
  const losses = lossesOf(history)
  const seen = (id: string) => history.filter((c) => c.left === id || c.right === id).length
  const met = (a: string, b: string) =>
    history.filter((c) => (c.left === a && c.right === b) || (c.left === b && c.right === a)).length
  const cost = ({ left, right }: Pair) =>
    met(left, right) * 100 + Math.abs((losses.get(left) ?? 0) - (losses.get(right) ?? 0)) * 10 + seen(left) + seen(right)
  const pairs = active.flatMap((left, i) => active.slice(i + 1).map((right) => ({ left, right })))
  const best = Math.min(...pairs.map(cost))
  return pairs.filter((pair) => cost(pair) === best)
}

export interface Ranked {
  readonly id: string
  readonly score: number
}

/**
 * Bradley–Terry strengths by the MM algorithm. Each font also draws once with
 * a virtual average font of strength 1, which keeps scores finite and fixes
 * the scale. `score` is the chance of beating that average font.
 */
export const rank = (ids: ReadonlyArray<string>, history: ReadonlyArray<Choice>): ReadonlyArray<Ranked> => {
  const points = new Map(ids.map((id) => [id, 0.5]))
  for (const { left, right, pick } of history) {
    const leftPoints = pick === "left" ? 1 : pick === "same" ? 0.5 : 0
    points.set(left, points.get(left)! + leftPoints)
    points.set(right, points.get(right)! + 1 - leftPoints)
  }
  let strength = new Map(ids.map((id) => [id, 1]))
  for (let i = 0; i < 300; i++) {
    const weight = new Map(ids.map((id) => [id, 1 / (strength.get(id)! + 1)]))
    for (const { left, right } of history) {
      const w = 1 / (strength.get(left)! + strength.get(right)!)
      weight.set(left, weight.get(left)! + w)
      weight.set(right, weight.get(right)! + w)
    }
    strength = new Map(ids.map((id) => [id, points.get(id)! / weight.get(id)!]))
  }
  return ids
    .map((id) => ({ id, score: strength.get(id)! / (strength.get(id)! + 1) }))
    .sort((a, b) => b.score - a.score)
}
