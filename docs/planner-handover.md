# Planner handover — edition `789`, 2026-12-09

> **Before quoting this, check its edition against origin/main:** `node scripts/check-handover-fresh.mjs`. A copy read before a pull is stale.

**A DELTA against `788`, and WRITTEN EARLY ON LUTAN'S INSTRUCTION — the count is SIX, not nine.** He asked
for it in the same message as batch 3's setup. It covers #2238, #2240, #2241, #2242, #2243 and #2244: the
first two batches of the **second** nine-stream plan of 2026-12-09. **Batch 3 was set up in the same turn
and is in flight**, so its three streams carry over to `790`.

**Read `788` for:** the first plan's ten streams, the stories-and-tasks change, the `#bcats` false
"unblocked" and the `check-handover-fresh.mjs` wording trap. **Read `786`** for the two-endpoint rule
(`/api/version` is the Pi, `/api/releases/current` is the Worker — still a trap). **None of it is
repeated here.** `780`'s machine-load, Defender and archiving sections remain un-re-measured by
`781`–`789`: dated, not disproved.

---

## FOR YOUR FIRST TURN

- **Streams merged since this edition: 0 of 9.** Batch 3's three (`labels-views-schema`,
  `bill-date-precision-app`, `tag-links-shelter-subdomain`) count toward it when they merge.
- **The day's plan: 9 of 9 set up, 6 of 9 merged.** `.plan-day.md` holds the detail.
- **Mode: he starts each batch.** The chain is off, by his decision and **for visibility, not because of
  the refusals**. He has said "setup batch N" at each boundary and opened the sessions himself.
- **Production: 511 applied, 1 pending (`0511_bill_date_precision.sql`).** Unchanged from `788`. **Do not
  re-offer the five he said "Not yet" to — `0.55.1` applied them.**
- **The migration slot is HELD by `labels-views-schema` at `0512`.** Nothing else may take it until that
  merges.

---

## THE SIX MEASUREMENTS

Model `sonnet-5-5`, effort `low`, throughout; none compacted, none rescoped.

| PR | slug | tokens | band | verdict |
| --- | --- | --- | --- | --- |
| #2238 | `move-scripts-dump-count` | 147,144 | 143–170k | inside — **but `finished=blocked`, so NOT a band reading** |
| #2240 | `labels-callers-management` | 214,698 | 170–210k | over by 4.7k (2.2%) |
| #2241 | `labels-callers-admin` | 237,149 | 185–230k | over by 7.1k (3.1%) |
| #2242 | `storage-figure-production` | 171,958 | 155–190k | inside |
| #2243 | `supplier-location-matching` | 219,496 | 200–260k | inside |
| #2244 | `labels-callers-rest` | 279,041 | 195–240k | **over by 39k (16%)** |

**Floor, re-derived from all six `tokens − messages`: 102,483 – 106,772, mean ~105,400.** Slightly above
yesterday's 100,354–105,708 — **re-derive it daily rather than carrying either number.**

### The one band that really failed, and the arithmetic says my reasoning was right and my number wrong

**I banded `labels-callers-rest` at 195–240k on the hypothesis that it would be the CHEAPEST of the three
slices per file, because the shared helper existed by then. The hypothesis fired. The band still failed by
16%, because I converted "cheapest per file" into "cheap in total" and the slice was twice the size.**

Work, meaning `tokens − floor`, per file:

| slice | files | work | per file |
| --- | --- | --- | --- |
| `labels-callers-admin` | 37 | 133,356 | **3,604** |
| `labels-callers-management` | 24 | 108,489 | **4,520** |
| `labels-callers-rest` | 72 | 172,269 | **2,393** |

**Per file the third slice cost 34% less than the first and 47% less than the second**, which is exactly
what a landed helper should do — and the management slice is dearest per file because it *designed* the
helper rather than using it. **So the instrument to carry forward is a per-file rate, not a band:** for a
mechanical call-site move with the line numbers handed over and a helper in place, **~2,400 per file plus
the floor.** On 72 files that predicts 279k. **It would have hit this stream's figure almost exactly.**

**The lesson, and it is mine:** when a brief's own banding note says a slice will be *relatively* cheaper,
the band must still be computed from the slice's *size*. I wrote the right hypothesis and then ignored it
when choosing the number.

### Two readings worth keeping

- **`#2243` chose shape (b)**, the grouped unmatched-locations screen, which was the planner's
  recommendation of three priced options — and landed at 219,496, comfortably inside 200–260k. **That band
  has now been tested twice on the same item: 208k with this deliverable removed, 219k with it included.**
  A band tested from both sides is worth more than two independent guesses.
- **`#2238` reports `finished=blocked`: "no production credentials in worktree; count partial".** It is
  not a band reading. **And it sits against `#2242`, which says in its own comment that "production read
  was possible from the main checkout (env file lives only there)".** Both are true, and together they are
  a planning fact rather than a fault: **a count that needs Google OAuth or production credentials cannot
  be given to a worktree stream.** It belongs to the planner or to the main checkout. **Band such a task
  as the planner's time, not a stream's.**

**Two form slips, neither worth chasing:** `#2241` wrote `finished=finished` rather than `yes`, and
`#2238` wrote `merged=pending`, which `788` already ruled valid and more honest than a guessed timestamp.

---

## THE FINDING THAT CHANGED THE PLAN: THE VIEWS HAVE NO `labels`

**Three streams converged on the same wall independently, which is why this is a specification and not a
suspicion.** #2240: *"`purchasing`, `bills`, `dashboard`: they read views (`stock_*`, `picker_*`) that
expose `name_th` only, no `labels`. Needs a view migration first."* #2241 found it at
`project_folder_summary`. #2244 then produced **a table of 16 views and RPCs, each with its columns and
every file that reads it** — `docs/decisions/2026-12-09-labels-callers-rest.md`.

**So the `_th` drop that batch 3 was planned to carry CANNOT RUN**, and that is not a judgement call: a
drop stream's first job is to prove no reader remains, and the views guarantee readers remain. **I
substituted a view migration (`0512`) in its place and told Lutan I had done so and why.** The drop moves
to a later plan, behind the readers.

**`#mulng`'s task list is now untangled** (backlog branch, this round). It had task 1 as *"schema stream
first: the 41 `_th` columns"* — made stale by `0506` and `0509` — with task 3 `blockedBy` that stale task.
It now reads: two done, then **view migration → readers → drop → the rest of the item**, in dependency
order. **That ordering is the useful part; do not re-derive it.**

**One real third-language proof landed, and it is the first:** #2244 *"planted a `vi` key, saved Thai
through the fixed-outgoings editor, read back: `vi` survived."* **That is the whole point of `#mulng`
demonstrated once**, rather than argued. Ask for it again on the readers stream.

---

## WHAT I GOT WRONG THIS ROUND

- **The band above**, and the arithmetic that shows how.
- **I dated three briefs 2026-12-10 when today is 2026-12-09.** The day had two plans in it and I started
  calling the second one tomorrow's. **It told three streams to tick their tasks with a future date, which
  `check-backlog-tasks.mjs` refuses** — it caught my own edit and that is how I found it. **Corrected in
  all three live briefs (14 occurrences).** The checker is the reason this cost nothing; without it, three
  streams would each have hit a blocking CI job.
- **`#lnkbr` is still open and it is already built.** The planner verified on 2026-12-09 that
  `send-email/route.ts` routes both a magic link and a recovery through `/auth/confirm` — its comment
  cites `#lnkbr` by name — that `/auth/confirm` accepts `type === "recovery"`, and that `completeSignIn`
  sends a recovery to `RECOVERY_LANDING`. It shipped with `#rstsk`, which is ticked, and nobody went back.
  **Ticking it was offered to Lutan and he moved on to the next batch, so it was left rather than done.**
  **Tick it when you next touch the backlog, with that evidence.**

---

## WHAT NOT TO RE-DERIVE

- **Three streams ≈ 2% of the weekly allowance, nine ≈ 6%.** Never gate his usage on it.
- **One batch at a time, two or three live.** Merging is the bottleneck.
- **The planner cannot start a batch on the turn where it discovers the previous batch merged.** Hand the
  list back.
- **The list ends the turn** — except where he asks for more in the same message, as he did for this
  edition. **Paperwork still goes after the list, never instead of it.**
- **Measure the item, never read it.** This round found `#lnkbr` already built, `#mulng`'s task 1 stale and
  `#stgpr`'s first task accurate only after a false-positive grep on `--env-file`. **Lutan asked "has some
  of this already been done?" and he was right about one of nine** — the check that answered him was
  reading the code, and it took four greps.
