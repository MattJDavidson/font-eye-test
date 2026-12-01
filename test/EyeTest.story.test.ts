import { CURATED } from "#domain/Curated"
import { DEFAULT_SETTINGS } from "#domain/Settings"
import { Story } from "@effect/ui/testing"
import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { EyeTestMessage, EyeTestNoDeps, LoadFonts, RollSeed, WaitBeforeReveal } from "../src/components/EyeTest.ts"

const fonts = CURATED.sans.slice(0, 5)
const props = { kind: "sans" as const, fonts, settings: DEFAULT_SETTINGS }
const rankOf = (id: string) => fonts.findIndex((font) => font.id === id)

describe("EyeTest", () => {
  it.effect("runs a blind test to the end and reports the preferred font first", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(EyeTestNoDeps, props)
      s.resolve(LoadFonts, EyeTestMessage.CompletedLoadFonts({ loaded: fonts.map((f) => f.id), failed: [] }))
        .resolve(RollSeed, EyeTestMessage.CompletedRollSeed({ seed: 7 }))

      let choices = 0
      while (s.current.emitted.length === 0) {
        assert.isTrue(choices++ < 200, "the test never ended")
        s.resolve(WaitBeforeReveal, EyeTestMessage.CompletedWaitBeforeReveal())
        const trial = s.model.current!
        s.send(EyeTestMessage.PickedSide({ side: rankOf(trial.a) < rankOf(trial.b) ? "a" : "b" }))
      }
      const [finished] = s.current.emitted
      s.emitted(finished!)
      assert.strictEqual(finished!.result.ranking[0]!.font.id, fonts[0]!.id)
      assert.strictEqual(finished!.result.choices, choices)
    }))

  it.effect("ignores a choice made before the pair is shown, and undoes the last choice", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(EyeTestNoDeps, props)
      s.resolve(LoadFonts, EyeTestMessage.CompletedLoadFonts({ loaded: fonts.map((f) => f.id), failed: [] }))
        .resolve(RollSeed, EyeTestMessage.CompletedRollSeed({ seed: 7 }))

      const first = s.model.current!
      // The pair is still hidden while WaitBeforeReveal runs, so this choice is ignored.
      s.keepPending(WaitBeforeReveal).send(EyeTestMessage.PickedSide({ side: "a" }))
      assert.strictEqual(s.model.history.length, 0)

      s.resolve(WaitBeforeReveal, EyeTestMessage.CompletedWaitBeforeReveal())
        .send(EyeTestMessage.PickedSide({ side: "a" }))
        .resolve(WaitBeforeReveal, EyeTestMessage.CompletedWaitBeforeReveal())
      assert.strictEqual(s.model.history.length, 1)

      s.send(EyeTestMessage.RequestedUndo())
      assert.strictEqual(s.model.history.length, 0)
      assert.deepStrictEqual(s.model.current, first)
    }))
})
