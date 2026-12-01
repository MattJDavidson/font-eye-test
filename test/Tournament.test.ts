import { type Choice, planNext, rank, replay, type Side, type Trial } from "#domain/Tournament"
import { describe, expect, it } from "@effect/vitest"

const ids = Array.from({ length: 12 }, (_, i) => `f${i}`)
const strength = (id: string) => Number(id.slice(1)) // f0 is the best

/** Runs a whole test with a chooser, returning the history. */
const play = (choose: (trial: Trial, step: number) => Side, seed = 42) => {
  const history: Array<Choice> = []
  let next = planNext(ids, history, seed)
  while (next.trial !== null) {
    if (history.length > 500) throw new Error("the test never ended")
    history.push({ ...next.trial, pick: choose(next.trial, history.length) })
    next = planNext(ids, history, next.seed)
  }
  return history
}

const prefersStronger = (trial: Trial): Side => (strength(trial.a) < strength(trial.b) ? "a" : "b")

describe("Tournament", () => {
  it("ranks a consistently preferred font first", () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const history = play(prefersStronger, seed)
      expect(rank(ids, history)[0]!.id).toBe("f0")
    }
  })

  it("only knocks a font out after two losses", () => {
    const history = play(prefersStronger)
    const mainLosses = new Map<string, number>()
    for (const choice of history.filter((c) => c.round === "main")) {
      const loser = choice.pick === "a" ? choice.b : choice.a
      mainLosses.set(loser, (mainLosses.get(loser) ?? 0) + 1)
    }
    // Every font but the winner lost twice in the knockout, so each had a second look.
    expect(ids.filter((id) => id !== "f0").every((id) => (mainLosses.get(id) ?? 0) >= 2)).toBe(true)
  })

  it("re-checks earlier pairs with the sides swapped", () => {
    const history = play(prefersStronger)
    const checks = history.filter((c) => c.round === "check")
    expect(checks.length).toBeGreaterThanOrEqual(3)
    for (const check of checks) {
      const original = history[check.ref!]!
      expect([check.a, check.b]).toEqual([original.b, original.a])
    }
    expect(replay(ids, history).consistent).toBe(checks.length)
  })

  it("brings a knocked-out font back once when a re-check reverses the earlier choice", () => {
    // Prefer the stronger font, except on re-checks, where the earlier loser wins.
    const history = play((trial) => (trial.round === "check" ? (strength(trial.a) < strength(trial.b) ? "b" : "a") : prefersStronger(trial)))
    const standing = replay(ids, history)
    expect(standing.revived.size).toBeGreaterThan(0)
    expect(standing.consistent).toBe(0)
  })

  it("ends even when every answer is “about the same”", () => {
    const history = play(() => "tie")
    expect(history.length).toBeLessThan(200)
  })
})
