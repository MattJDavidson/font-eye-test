import { STARTERS } from "#domain/Font"
import type { Pair } from "#domain/Tournament"
import { Story } from "@effect/ui/testing"
import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { EyeTestMessage, EyeTestNoDeps, LoadFonts, ShowNextPair } from "../src/components/EyeTest.ts"

const fonts = STARTERS.sans.slice(0, 5)
const props = { kind: "sans" as const, fonts }
const rankOf = (id: string) => fonts.findIndex((font) => font.id === id)

/** Settles the pending ShowNextPair with the first pair it was given, sides unchanged. */
const showFirstPair = (s: Story.Steps<typeof EyeTestNoDeps>) => {
  const [pending] = s.current.pending
  const { pairs } = pending!.command.args as { readonly pairs: ReadonlyArray<Pair> }
  return s.resolve(ShowNextPair, EyeTestMessage.CompletedShowNextPair({ pair: pairs[0]! }))
}

describe("EyeTest", () => {
  it.effect("runs a blind test to the end and reports the preferred font first", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(EyeTestNoDeps, props)
      s.resolve(LoadFonts, EyeTestMessage.CompletedLoadFonts({ loaded: fonts.map((f) => f.id) }))
      while (s.current.emitted.length === 0) {
        showFirstPair(s)
        const { left, right } = s.model.current!
        s.send(EyeTestMessage.PickedSide({ pick: rankOf(left) < rankOf(right) ? "left" : "right" }))
      }
      const [finished] = s.current.emitted
      s.emitted(finished!)
      assert.strictEqual(finished!.result.ranking[0]!.font.id, fonts[0]!.id)
      assert.strictEqual(finished!.result.choices, s.model.history.length)
    }))

  it.effect("undoes the last choice and shows that pair again", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(EyeTestNoDeps, props)
      s.resolve(LoadFonts, EyeTestMessage.CompletedLoadFonts({ loaded: fonts.map((f) => f.id) }))
      showFirstPair(s)
      const first = s.model.current!
      s.send(EyeTestMessage.PickedSide({ pick: "left" }))
      showFirstPair(s).send(EyeTestMessage.RequestedUndo())
      assert.strictEqual(s.model.history.length, 0)
      assert.deepStrictEqual(s.model.current, first)
    }))
})
