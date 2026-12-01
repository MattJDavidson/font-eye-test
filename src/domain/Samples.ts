import type { Kind } from "./Font.ts"

/**
 * Text shown in every pair, rotated so consecutive pairs differ. Each sample
 * has characters that are easy to confuse (I l 1, O 0, rn m). Prose samples
 * are paragraphs; monospace samples are one preformatted block.
 */
export const SAMPLES: Record<Kind, ReadonlyArray<ReadonlyArray<string>>> = {
  sans: [
    [
      "Issue the new key first, let both keys work for one deploy, then revoke the old one. Copying the ID k1-Il0O-2026 wrong here costs an hour.",
      "The last run took 6 minutes 41 seconds and moved 1,048,576 rows without a single retry."
    ],
    [
      "Notifications are off between 22:00 and 07:30. You have 3 unread messages from Illya, Olga and Ruth about the minimum illumination survey.",
      "Your plan renews on 01/12/2026 for £14.99. Choose Manage to change it, or cancel before the next billing cycle."
    ]
  ],
  serif: [
    [
      "Good type gets out of the way. You notice the words, not the letters, even at eleven at night on a dim screen, three chapters into something long.",
      "Nothing should snag the eye as it moves from the end of one line to the start of the next."
    ],
    [
      "The ferry left at quarter past nine. Margaret stood at the rail with her coffee going cold, watching the harbour lights shrink to a thin line of gold.",
      "She had packed in a hurry: two jumpers, a notebook, an unanswered letter, and a map from 1984 that was almost certainly wrong."
    ]
  ],
  mono: [
    [`def retry(fn, attempts=3, delay=0.5):
    # 0O Il1 rn/m {} [] ()
    for i in range(1, attempts + 1):
        if (r := fn()) is not None and r >= 0:
            return r
        time.sleep(delay * 2 ** i)`],
    [`$ kubectl logs deploy/api --since=1h | rg -i err
2026-12-01T11:35:23Z ERROR id=0x1Il0O8 retry=3/5
-   timeout_ms: 1000
+   timeout_ms: 10_000  # was 1000`]
  ]
}
