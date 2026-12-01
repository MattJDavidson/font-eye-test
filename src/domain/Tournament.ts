import { Schema } from "effect"

/**
 * The eye test as a double-elimination knockout with re-checks and a playoff.
 *
 * - A font is out after two losses ("about the same" costs both fonts half a loss).
 * - About every fifth choice repeats an earlier decided pair with the sides swapped.
 *   Preferring a knocked-out font on a re-check brings it back, once.
 * - When one font is left, the top four by overall score meet once more.
 * - The ranking is a Bradley–Terry fit over every choice, not the knockout order.
 *
 * Everything here is pure. Randomness comes from a seed carried in the Model.
 */

export const Side = Schema.Literals(["a", "b", "tie"])
export type Side = typeof Side.Type

export const Round = Schema.Literals(["main", "check", "playoff"])
export type Round = typeof Round.Type

/** Two fonts to compare: `a` is shown on the left, `b` on the right. */
export const Trial = Schema.Struct({
  a: Schema.String,
  b: Schema.String,
  round: Round,
  /** For a re-check, the index in the history of the choice it repeats. */
  ref: Schema.NullOr(Schema.Number)
})
export type Trial = typeof Trial.Type

export const Choice = Schema.Struct({ ...Trial.fields, pick: Side })
export type Choice = typeof Choice.Type

const CHECK_EVERY = 5
const MIN_CHECKS = 3
const PLAYOFF_SIZE = 4
const MAX_FINAL_TIES = 3

// mulberry32: small, fast and good enough to shuffle a few fonts.
const rng = (seed: number) => {
  let state = seed >>> 0
  return {
    next: (): number => {
      state = (state + 0x6d2b79f5) >>> 0
      let t = state
      t = Math.imul(t ^ (t >>> 15), t | 1)
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    },
    seed: (): number => state
  }
}
type Rng = ReturnType<typeof rng>

const shuffle = <A>(items: ReadonlyArray<A>, random: Rng): Array<A> => {
  const out = items.slice()
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random.next() * (i + 1))
    ;[out[i], out[j]] = [out[j]!, out[i]!]
  }
  return out
}

const pairKey = (a: string, b: string): string => (a < b ? `${a}|${b}` : `${b}|${a}`)

const winnerOf = (choice: Choice): string | null =>
  choice.pick === "tie" ? null : choice.pick === "a" ? choice.a : choice.b

const loserOf = (choice: Choice): string | null =>
  choice.pick === "tie" ? null : choice.pick === "a" ? choice.b : choice.a

export interface Standing {
  readonly losses: ReadonlyMap<string, number>
  readonly trials: ReadonlyMap<string, number>
  readonly faced: ReadonlySet<string>
  readonly playoffs: ReadonlySet<string>
  readonly checked: ReadonlySet<number>
  readonly revived: ReadonlySet<string>
  readonly main: number
  readonly checks: number
  /** Re-checks answered the same way as before; "about the same" counts half. */
  readonly consistent: number
  readonly finalTies: number
}

/** Replays the history from the start, so undo is just dropping the last choice. */
export const replay = (ids: ReadonlyArray<string>, history: ReadonlyArray<Choice>): Standing => {
  const losses = new Map(ids.map((id) => [id, 0]))
  const trials = new Map(ids.map((id) => [id, 0]))
  const faced = new Set<string>()
  const playoffs = new Set<string>()
  const checked = new Set<number>()
  const revived = new Set<string>()
  let main = 0
  let checks = 0
  let consistent = 0
  let finalTies = 0
  const active = () => ids.filter((id) => (losses.get(id) ?? 0) < 2).length

  history.forEach((choice) => {
    trials.set(choice.a, (trials.get(choice.a) ?? 0) + 1)
    trials.set(choice.b, (trials.get(choice.b) ?? 0) + 1)
    const winner = winnerOf(choice)

    if (choice.round === "playoff") {
      playoffs.add(pairKey(choice.a, choice.b))
      return
    }
    if (choice.round === "check") {
      const original = choice.ref === null ? undefined : history[choice.ref]
      if (original === undefined) return
      checks++
      checked.add(choice.ref!)
      const before = winnerOf(original)
      const beforeLoser = loserOf(original)
      if (winner === before) consistent++
      else if (winner === null) consistent += 0.5
      else if (beforeLoser !== null && (losses.get(beforeLoser) ?? 0) >= 2 && !revived.has(beforeLoser)) {
        losses.set(beforeLoser, (losses.get(beforeLoser) ?? 0) - 1)
        revived.add(beforeLoser)
      }
      return
    }

    main++
    faced.add(pairKey(choice.a, choice.b))
    if (winner === null) {
      if (active() === 2) finalTies++
      else {
        losses.set(choice.a, (losses.get(choice.a) ?? 0) + 0.5)
        losses.set(choice.b, (losses.get(choice.b) ?? 0) + 0.5)
      }
    } else {
      finalTies = 0
      const loser = loserOf(choice)!
      losses.set(loser, (losses.get(loser) ?? 0) + 1)
    }
  })

  return { losses, trials, faced, playoffs, checked, revived, main, checks, consistent, finalTies }
}

const activeIds = (ids: ReadonlyArray<string>, standing: Standing) =>
  ids.filter((id) => (standing.losses.get(id) ?? 0) < 2)

const isKnockoutDone = (ids: ReadonlyArray<string>, standing: Standing): boolean => {
  const active = activeIds(ids, standing)
  return active.length <= 1 || (active.length === 2 && standing.finalTies >= MAX_FINAL_TIES)
}

const sides = (x: string, y: string, round: Round, ref: number | null, random: Rng): Trial =>
  random.next() < 0.5 ? { a: x, b: y, round, ref } : { a: y, b: x, round, ref }

/** The next pair to show, or `null` when the test is over. */
export const planNext = (
  ids: ReadonlyArray<string>,
  history: ReadonlyArray<Choice>,
  seed: number
): { readonly trial: Trial | null; readonly seed: number } => {
  const random = rng(seed)
  const done = (trial: Trial | null) => ({ trial, seed: random.seed() })
  if (ids.length < 2) return done(null)

  const standing = replay(ids, history)
  const active = activeIds(ids, standing)
  const knockoutDone = isKnockoutDone(ids, standing)

  const unchecked = history.flatMap((choice, index) =>
    choice.round === "main" && choice.pick !== "tie" && !standing.checked.has(index) ? [index] : []
  )
  const lastWasCheck = history.at(-1)?.round === "check"
  const checkDue = Math.floor(standing.main / CHECK_EVERY) > standing.checks
  if (
    // Mid-knockout, re-checks never come back to back; at the end they all run before the playoff starts.
    unchecked.length > 0 && (!lastWasCheck || knockoutDone) &&
    (checkDue || (knockoutDone && standing.checks < MIN_CHECKS))
  ) {
    // Prefer pairs whose loser has since been knocked out; near the end, pairs with the leader.
    const isOut = (index: number) => {
      const loser = loserOf(history[index]!)!
      return (standing.losses.get(loser) ?? 0) >= 2 && !standing.revived.has(loser)
    }
    let pool = unchecked.filter(isOut)
    const leader = active[0]
    if (knockoutDone && leader !== undefined) {
      const withLeader = pool.filter((i) => history[i]!.a === leader || history[i]!.b === leader)
      if (withLeader.length > 0) pool = withLeader
    }
    if (pool.length === 0) pool = unchecked
    const ref = pool[Math.floor(random.next() * pool.length)]!
    const original = history[ref]!
    // The same pair with the sides swapped.
    return done({ a: original.b, b: original.a, round: "check", ref })
  }

  if (knockoutDone) {
    // The four are fixed when the playoff starts, so its own results can't change who plays.
    const started = history.findIndex((choice) => choice.round === "playoff")
    const top = rank(ids, started === -1 ? history : history.slice(0, started)).slice(0, PLAYOFF_SIZE).map((row) => row.id)
    const todo: Array<readonly [string, string]> = []
    for (let i = 0; i < top.length; i++) {
      for (let j = i + 1; j < top.length; j++) {
        if (!standing.playoffs.has(pairKey(top[i]!, top[j]!))) todo.push([top[i]!, top[j]!])
      }
    }
    if (todo.length === 0) return done(null)
    const [x, y] = todo[Math.floor(random.next() * todo.length)]!
    return done(sides(x, y, "playoff", null, random))
  }

  const trialsOf = (id: string) => standing.trials.get(id) ?? 0
  const lossesOf = (id: string) => standing.losses.get(id) ?? 0
  const first = shuffle(active, random).sort((x, y) => trialsOf(x) - trialsOf(y))[0]!
  const rival = shuffle(active.filter((id) => id !== first), random).sort((x, y) =>
    Number(standing.faced.has(pairKey(first, x))) - Number(standing.faced.has(pairKey(first, y))) ||
    Math.abs(lossesOf(x) - lossesOf(first)) - Math.abs(lossesOf(y) - lossesOf(first)) ||
    trialsOf(x) - trialsOf(y)
  )[0]!
  return done(sides(first, rival, "main", null, random))
}

/** A rough count of the choices left, for the progress bar. */
export const remaining = (ids: ReadonlyArray<string>, history: ReadonlyArray<Choice>): number => {
  const standing = replay(ids, history)
  const active = activeIds(ids, standing)
  const lossesLeft = active.reduce((n, id) => n + (2 - (standing.losses.get(id) ?? 0)), 0) - 1.5
  const playoff = PLAYOFF_SIZE * (PLAYOFF_SIZE - 1) / 2 - standing.playoffs.size
  const checks = active.length <= 2 ? Math.max(0, MIN_CHECKS - standing.checks) : 0
  return Math.max(1, Math.round(Math.max(0, lossesLeft) * 1.2 + checks + playoff))
}

export interface Ranked {
  readonly id: string
  /** Estimated chance of beating an average font in this test, 0 to 1. */
  readonly score: number
  readonly wins: number
  readonly losses: number
  readonly ties: number
}

/**
 * Bradley–Terry strengths fitted with the MM algorithm. Each font also gets one
 * virtual tie against an average font of strength 1, which keeps every score
 * finite and fixes the scale.
 */
export const rank = (ids: ReadonlyArray<string>, history: ReadonlyArray<Choice>): ReadonlyArray<Ranked> => {
  const index = new Map(ids.map((id, i) => [id, i]))
  const n = ids.length
  const wins = new Array<number>(n).fill(0.5)
  const record = ids.map(() => ({ wins: 0, losses: 0, ties: 0 }))
  const games: Array<readonly [number, number]> = []
  for (const choice of history) {
    const a = index.get(choice.a)
    const b = index.get(choice.b)
    if (a === undefined || b === undefined) continue
    const scoreA = choice.pick === "a" ? 1 : choice.pick === "tie" ? 0.5 : 0
    wins[a]! += scoreA
    wins[b]! += 1 - scoreA
    games.push([a, b])
    if (choice.pick === "tie") {
      record[a]!.ties++
      record[b]!.ties++
    } else {
      const [w, l] = choice.pick === "a" ? [a, b] : [b, a]
      record[w]!.wins++
      record[l]!.losses++
    }
  }
  let strength = new Array<number>(n).fill(1)
  for (let iteration = 0; iteration < 500; iteration++) {
    const denominator = strength.map((p) => 1 / (p + 1))
    for (const [a, b] of games) {
      const d = 1 / (strength[a]! + strength[b]!)
      denominator[a]! += d
      denominator[b]! += d
    }
    strength = strength.map((_, i) => wins[i]! / denominator[i]!)
  }
  return ids
    .map((id, i) => ({ id, score: strength[i]! / (strength[i]! + 1), ...record[i]! }))
    .sort((x, y) => y.score - x.score)
}

/** Fonts still in the knockout when it ended: one winner, or two that finished level. */
export const champions = (ids: ReadonlyArray<string>, history: ReadonlyArray<Choice>): ReadonlyArray<string> =>
  activeIds(ids, replay(ids, history))
