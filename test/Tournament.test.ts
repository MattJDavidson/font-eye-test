import { type Choice, finish, nextPair } from "#domain/Tournament"
import { describe, expect, it } from "@effect/vitest"

const order = Array.from({ length: 12 }, (_, i) => `f${i}`).reverse()
const rankOf = (id: string) => Number(id.slice(1)) // f0 is the favourite

const play = (pick: (left: string, right: string) => Choice["pick"]) => {
  const history: Array<Choice> = []
  for (let pair = nextPair(order, history); pair !== null; pair = nextPair(order, history)) {
    history.push({ ...pair, pick: pick(pair.left, pair.right) })
    expect(history.length).toBeLessThanOrEqual(2 * order.length)
  }
  return history
}

describe("Tournament", () => {
  it("keeps a consistently preferred font in, and gives every other font a second loss", () => {
    const history = play((left, right) => (rankOf(left) < rankOf(right) ? "left" : "right"))
    const [winner, ...rest] = finish(order, history)
    expect(winner).toMatchObject({ id: "f0", out: null })
    const losses = (id: string) => history.filter((c) => (c.pick === "left" ? c.right : c.left) === id).length
    expect(rest.every((entry) => losses(entry.id) === 2)).toBe(true)
  })

  it("ends with no font winning a choice when every answer is “about the same”", () => {
    const ranking = finish(order, play(() => "same"))
    expect(ranking.every((entry) => entry.wins === 0)).toBe(true)
  })
})
