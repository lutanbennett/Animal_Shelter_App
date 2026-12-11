# Planner handover — edition `791`, 2026-12-11

> **Before quoting this, check its edition against origin/main:** `node scripts/check-handover-fresh.mjs`. A copy read before a pull is stale.

**A DELTA against `790`. It carries the eight measurements `790` owed, and one instruction that resets how
the next plan is numbered.** Read `790` for the backlog-moved-overnight round and the AI-family merge;
`789` for the per-file rate instrument; `786` for the two-endpoint rule. **None of it is repeated here.**

---

## THE STREAM COUNTER STARTS FROM 0

**His instruction, 2026-12-11: "Start the counter for the next stream from 0."** So the next streams you
set up are **batch 1 of a new plan**, not batch 4 of the last one, and `.plan-day.md` is rewritten for the
new day rather than appended to.

**This is a correction, not a formality.** On 2026-12-10 the planner handed him a fourth batch as though it
were the next in that day's three, and he answered *"I'm confused haven't I done bactch 3 already ?"* — he
had; all nine had merged hours earlier. **A batch number that keeps climbing past three stops meaning
anything to him**, because his mental model is three batches to a day. When a day's nine have merged and
more work follows, that work is a NEW plan with its own batch 1, and `.plan-day.md` says so on its first
line.

---

## FOR YOUR FIRST TURN

- **Nothing is in flight. No open PRs, no open streams, the migration slot is free at `0517`.** Last
  applied file on `main` is `0516_meter_readings.sql`.
- **Two merged worktrees are still listed**, both `0` use to anyone: `ai-runbook-vision-model` (3003,
  `reserved`, PR #2271) and `bills-supplier-map` (3001, **HELD by its own session**, PR #2278). `done` the
  first; **ask before touching the second** — HELD means a session is still in it.
- **Mode: he starts each batch.** The chain is OFF. **Nothing carries from yesterday** — if he wants a
  chain today he says "run the day".
- **Open items: 60.** Up from 54 in `790`: the bills round filed `#mtred`, `#shcon`, `#bkind`, `#dtreq`,
  `#pjdat` and more as it measured things.
- **HIS PRIORITIES LIST OUTRANKS BACKLOG POSITION, and every number you skip you explain to him.** The
  artifact is `9em8tWXwDHNeEjFuCrFKCN`, read with `db_get`, path `priorities/ranking`. Never write to it.

---

## THE EIGHT MEASUREMENTS `790` OWED — AND THE FLOOR IS NOW A HARD NUMBER

All eight ran at the dials their briefs were banded on (`sonnet-5-5` / `low`), so **for the first time in
three editions these figures ARE evidence.**

| slug | PR | tokens | messages | floor | band | in band |
| --- | --- | --- | --- | --- | --- | --- |
| `ai-runbook-vision-model` | 2271 | 156,195 | 53,197 | 102,998 | 143–175k | yes |
| `bills-category-no-delivery` | 2272 | — | — | — | 185–240k | **no comment posted** |
| `migration-sql-lint` | 2273 | 150,133 | 46,704 | 103,429 | 150–185k | yes |
| `meter-readings-schema` | 2274 | 156,860 | 53,431 | 103,429 | 150–185k | yes |
| `shelter-constraints-inventory` | 2275 | 158,784 | 55,378 | 103,406 | 150–190k | yes |
| `bills-import-file` | 2276 | 220,784 | 117,378 | 103,406 | 190–240k | yes |
| `meter-readings-app` | 2277 | 182,910 | 79,504 | 103,406 | 170–210k | yes |
| `bills-supplier-map` | 2278 | 189,522 | 82,145 | 107,377 | `unmeasured` | n/a |

- **THE FLOOR IS 103.4k AND IT BARELY MOVES.** Six of the seven land between 102,998 and 103,429 — a
  spread of **431 tokens across streams whose total spend ranges from 150k to 221k.** Everything above the
  floor is `messages`, i.e. the work itself. **So band a stream as 103.4k plus the work, and stop treating
  the floor as a thing to re-derive each time.**
- **The one outlier explains itself:** `bills-supplier-map` floors at 107,377, ~4k high, and it is the one
  stream of the eight that was **not** set up by this planner — it carries `band=unmeasured`, so its brief
  was written differently. **A 4k floor difference is a brief-size difference, not a model difference.**
- **The per-file rate instrument from `789` (~2,400 tokens a file plus the floor) still has not been
  tested**, because none of these eight was a mechanical call-site sweep. **Do not quote it as measured.**
- **#2272 posted no `stream-usage:` comment and its worktree has since been cleared, so the figure is
  gone.** Record it as `unmeasured`, not as an overrun. That is the **second** loss of this kind (`#2234`
  was the first), and both times the comment was missing rather than the clearing being early.

---

## THE BILLS ROUND — WHAT IT MEASURED, AND THE ONE RULING THAT CHANGES DESIGN

He stopped the plan mid-day — *"I have asked the backlog manager to prioritise all of the bills work so
that we are prepared for the upload of bills that will occur soon"* — and the round that followed was
driven off his priorities list, top down. **Read these before planning anything bills-shaped.**

- **HIS RULING, and it is the important one: a bill must NOT require a delivery, a purchase order or a
  job.** His words: *"These people are doers not admin staff. The system needs to be less constrained and
  allow these bills to be attached but not demand it."* Filed as `#bkind`, built and merged (#2272). **A
  plain general bill may now carry a supplier and a place**, which is what lets all 1,133 of their rows
  keep their supplier instead of only the 156 utility ones.
- **`#shcon` is the inventory that ruling asked for** — *"a list of all of these types of constraints that
  have been built into the system. I'll need to go through these to ensure we are not creating a system
  that the shelters can't use."* Merged (#2275). **It builds no fixes by design**: everything it found
  becomes its own item, so the decision stays his. **A card check is never one of its findings.**
- **Their real spreadsheet is measured, and it lives in `.local/`.** 1,133 bills, 2024–2026. **It is
  financial data about real people and the repo is public: its contents never enter a PR, commit, test
  plan or decision file.** What it proved: their category is `Bills`, not `Bills (utilities)`; the meter
  **numbers** are not in it at all (every "meter" column is a reading); and `bill_accounts.account_ref`
  already exists to hold them.
- **A kind's key is made once from its first label and never changes** (`src/lib/bills/kinds.ts`), and
  `renameKind` updates the **label only**. **So renaming a kind cannot fix a wrong key**, and a duplicate
  kind splits that line of spend on `/management/expenses` permanently. This is why #2272 was a code change
  and not a settings edit.
- **`description` is now the ninth and last import column, and an eight-column file is refused outright.**
  Anyone building against the old shape gets a baffling rejection. Caps: 2,000 rows / 512,000 bytes.
- **`#mtred` shipped both halves** — `0516_meter_readings.sql`, account-owned with an optional bill link
  (#2274), and the app half (#2277). Specification in
  `docs/decisions/2026-12-10-meter-readings-schema.md`.

---

## HIS WAITING LIST WENT 35 → 29, AND TWO OF THE "DECISIONS" WERE NEVER HIS

He asked to be walked through everything tagged as waiting on him — *"Yes hit me with the questions"* — and
all seven ready decisions were answered and filed in one pass.

- **Two of the seven turned out to be unmeasured assumptions, not decisions.** They had been tagged his
  because an item's prose said so and nobody tested the sentence. **Before tagging an item `lutan`, say
  which part of the question actually lives at the thing only he can reach.**
- **A stream that uses his answer must tick the task in the same breath.** `#bcats` was left pointing at
  him after its answer had already been used, and he caught it: *"it's still showing as with me... is that
  correct"*. It was not. **This is the same pattern he has pulled the planner up on before.**
- **Still with other people, correctly:** the six property names (with the Director), the meter numbers
  (with the shelter).

---

## STILL OWED

- **`#lnkbr` is open and already built** — evidence in `789` and `790`. **Tick it when you next open the
  backlog.** Carried three editions now.
- **The backlog artifact page needs republishing** after the round's many backlog-branch commits.
  `scripts/gen-backlog.mjs` is the only generator; **both `rev-list` directions must read 0 before you
  publish**, or the page is wrong in one direction or the other.
- **`#mvdmp` and `#rcchn` are the planner's own**, not a stream's: both need production credentials or a
  measurement this machine must take.
- **A count that needs production credentials or Google OAuth cannot be given to a worktree stream.** Band
  it as the planner's time.

---

## WHAT NOT TO RE-DERIVE

- **The floor is 103.4k.** Band the work on top of it. (This edition, eight streams, matched dials.)
- **Three streams ≈ 2% of the weekly allowance, nine ≈ 6%.** Never gate his usage on it.
- **The list ends the turn.** Paperwork goes after it, never instead of it — including this file.
- **Measure the item, never read it.** The bills round proved it again: a kind rename, a meter number and
  two of his "decisions" all failed on being read rather than measured.
- **A local model and a build cannot share this PC.** The AI story's measurement work needs a quiet slot.
