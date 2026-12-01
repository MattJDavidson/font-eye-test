import type { FontKind } from "./Font.ts"

/** A run of text, optionally bold. Samples avoid italics: some families have none, and a faked one looks worse. */
export type Run = string | { readonly strong: string }
export type Paragraph = ReadonlyArray<Run>

export type Sample =
  | { readonly _tag: "Prose"; readonly paragraphs: ReadonlyArray<Paragraph> }
  | { readonly _tag: "Code"; readonly text: string }

const prose = (...paragraphs: ReadonlyArray<Paragraph>): Sample => ({ _tag: "Prose", paragraphs })
const code = (text: string): Sample => ({ _tag: "Code", text })

// Each sample includes characters that are easy to confuse: I l 1, O 0, rn m.
export const SAMPLES: Readonly<Record<FontKind, ReadonlyArray<Sample>>> = {
  sans: [
    prose(
      [
        "Issue the new key first, let both keys work for one deploy, then revoke the old one. Copying the ID k1-Il0O-2026 wrong here costs an hour, so the letters have to be clear at a glance."
      ],
      ["The last run took 6 minutes 41 seconds and moved ", { strong: "1,048,576 rows" }, " without a single retry."]
    ),
    prose(
      [
        "Notifications are off between 22:00 and 07:30. You have 3 unread messages from Illya, Olga and Ruth about the minimum illumination survey."
      ],
      ["Your plan renews on 01/12/2026 for £14.99. Choose ", { strong: "Manage" }, " to change it, or cancel before the next billing cycle."]
    ),
    prose(
      [
        "Before you start, check the service reads its keys from the secret store and not from a local file. Then confirm all 11 lights in the hall work and the clinic entrance reaches 100 lux."
      ],
      ["If anything fails, ", { strong: "stop and write it down" }, " rather than trying again straight away."]
    )
  ],
  serif: [
    prose(
      [
        "Good type gets out of the way. You notice the words, not the letters, even at eleven at night on a dim screen, three chapters into something long."
      ],
      [
        "The shapes should carry you forward without effort, and nothing should snag the eye as it moves from the end of one line to the start of the next."
      ]
    ),
    prose(
      [
        "The ferry left at quarter past nine. Margaret stood at the rail with her coffee going cold, watching the harbour lights shrink to a thin line of gold."
      ],
      [
        "She had packed in a hurry: two jumpers, a notebook, the letter from her brother she still hadn't answered, and a map from 1984 that was ",
        { strong: "almost certainly wrong" },
        "."
      ]
    ),
    prose(
      [
        "The minutes record that the bridge was inspected in good light, that minor cracking was found in 11 of the 104 rivets, and that repairs would cost roughly £3,200."
      ],
      ["Nobody, it seems, asked who would pay, or why the last inspection, in illuminated conditions, had missed it."]
    )
  ],
  mono: [
    code(`def retry(fn, attempts=3, delay=0.5):
    # 0O Il1 rn/m {} [] ()
    for i in range(1, attempts + 1):
        if (r := fn()) is not None and r >= 0:
            return r
        time.sleep(delay * 2 ** i)
    raise TimeoutError(f"gave up: {attempts}")`),
    code(`$ kubectl logs deploy/api --since=1h | rg -i err
2026-12-01T11:35:23Z ERROR id=0x1Il0O8 retry=3/5
2026-12-01T11:35:24Z WARN  path=/var/lib/app/l1
-   timeout_ms: 1000
+   timeout_ms: 10_000  # was 1000
$ git log --oneline -3 | cat`),
    code(`export const config = {
  region: "eu-west-1",  // l vs 1, O vs 0
  retries: 3,
  match: (a, b) => a !== b && a <= 10,
  paths: ["/opt/i18n", "./lib/Il1"],
  ok: true || false,
};`)
  ]
}
