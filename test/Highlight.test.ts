import { highlight } from "#domain/Highlight"
import { SAMPLES } from "#domain/Samples"
import { describe, expect, it } from "@effect/vitest"

describe("highlight", () => {
  it("keeps the text intact and colours each kind of token", () => {
    for (const sample of SAMPLES.mono) expect(highlight(sample).map(([, text]) => text).join("")).toBe(sample)
    const kinds = (code: string) => highlight(code).filter(([kind]) => kind !== null)
    expect(kinds(`def f(x): return "a" # note`)).toEqual([
      ["keyword", "def"], ["fn", "f"], ["keyword", "return"], ["string", `"a"`], ["comment", "# note"]
    ])
    expect(kinds("- old\n+ new\nERROR id=0x1")).toEqual([["red", "- old"], ["string", "+ new"], ["red", "ERROR"], ["number", "0x1"]])
  })
})
