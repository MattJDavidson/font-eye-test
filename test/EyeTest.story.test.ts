import { STARTERS } from "#domain/Font"
import { Story } from "@effect/ui/testing"
import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { EyeTest, EyeTestMessage, LoadFonts, ShowPair } from "../src/components/EyeTest.ts"

const fonts = STARTERS.sans.slice(0, 5)
const ids = fonts.map((font) => font.id)

/** Settles the pending ShowPair with the pair it was given, sides unchanged. */
const show = (s: Story.Steps<typeof EyeTest>) => {
  const { pair } = s.current.pending[0]!.command.args as { readonly pair: { left: string; right: string } }
  return s.resolve(ShowPair, EyeTestMessage.CompletedShowPair({ pair }))
}

describe("EyeTest", () => {
  it.effect("runs to the end and reports the preferred font first", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(EyeTest, { kind: "sans", fonts, theme: "One Dark" })
      s.resolve(LoadFonts, EyeTestMessage.CompletedLoadFonts({ order: ids }))
      while (s.current.emitted.length === 0) {
        const { left, right } = show(s).model.current!
        s.send(EyeTestMessage.PickedSide({ pick: ids.indexOf(left) < ids.indexOf(right) ? "left" : "right" }))
      }
      const [finished] = s.current.emitted
      s.emitted(finished!)
      assert.strictEqual(finished!.result.ranking[0]!.font.id, ids[0])
      assert.isTrue(finished!.result.clear)
    }))

  it.effect("ignores a pick while the samples are hidden, and undo restores the pair", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(EyeTest, { kind: "sans", fonts, theme: "One Dark" })
      s.resolve(LoadFonts, EyeTestMessage.CompletedLoadFonts({ order: ids }))
      s.keepPending(ShowPair).send(EyeTestMessage.PickedSide({ pick: "left" }))
      assert.strictEqual(s.model.history.length, 0)
      const first = show(s).model.current!
      show(s.send(EyeTestMessage.PickedSide({ pick: "left" }))).send(EyeTestMessage.RequestedUndo())
      assert.strictEqual(s.model.history.length, 0)
      assert.deepStrictEqual(s.model.current, first)
    }))
})
