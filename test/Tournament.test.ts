import { type Choice, nextPairs, type Pick, rank, standing } from "#domain/Tournament"
import { describe, expect, it } from "@effect/vitest"

const ids = Array.from({ length: 12 }, (_, i) => `f${i}`)
const strength = (id: string) => Number(id.slice(1)) // f0 is the best

/** Plays a whole test, taking the n-th fairest pair each time. */
const play = (choose: (left: string, right: string) => Pick, n = 0) => {
  const history: Array<Choice> = []
  for (let pairs = nextPairs(ids, history); pairs.length > 0; pairs = nextPairs(ids, history)) {
    const { left, right } = pairs[n % pairs.length]!
    history.push({ left, right, pick: choose(left, right) })
    expect(history.length).toBeLessThanOrEqual(2 * ids.length)
  }
  return history
}

const prefersStronger = (left: string, right: string): Pick => (strength(left) < strength(right) ? "left" : "right")

describe("Tournament", () => {
  it("ranks a consistently preferred font first", () => {
    for (const n of [0, 1, 2, 3]) expect(rank(ids, play(prefersStronger, n))[0]!.id).toBe("f0")
  })

  it("knocks a font out only after its second loss", () => {
    const history = play(prefersStronger)
    const losses = (id: string) =>
      history.filter((c) => (c.pick === "left" ? c.right : c.left) === id).length
    expect(ids.filter((id) => id !== "f0").every((id) => losses(id) === 2)).toBe(true)
    expect(losses("f0")).toBe(0)
  })

  it("ends when every answer is “about the same”", () => {
    const history = play(() => "same")
    expect(standing(ids, history).length).toBeLessThanOrEqual(1)
  })
})
