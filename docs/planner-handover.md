# Planner handover — edition `790`, 2026-12-10

> **Before quoting this, check its edition against origin/main:** `node scripts/check-handover-fresh.mjs`. A copy read before a pull is stale.

**A DELTA against `789`, and it carries NO MEASUREMENTS — written on Lutan's instruction while batch 3 is
still in flight.** Nothing has merged since `789`: the last merge on `main` is `789`'s own PR (#2245,
2026-12-09 23:23 +07). **The three streams of the second plan's batch 3 are open and committing this
morning**, so they carry over to `791`, which owes all three readings.

**Read `789` for:** the six measurements of batches 1 and 2, the per-file rate instrument, the views
finding and the band I got wrong. **Read `788`** for the first plan's ten streams and the
stories-and-tasks change. **Read `786`** for the two-endpoint rule (`/api/version` is the Pi,
`/api/releases/current` is the Worker — still a trap). **None of it is repeated here.** `780`'s
machine-load, Defender and archiving sections remain un-re-measured by `781`–`790`: dated, not disproved.

---

## FOR YOUR FIRST TURN

- **Streams merged since `789`: 0 of 9.** The day's plan is **9 of 9 set up, 6 of 9 merged**, and
  **batch 3 has crossed the day boundary still open.** `.plan-day.md` holds the detail and says
  2026-12-09; the plan is that day's, read on this one.
- **Where batch 3 actually stands, read from the branches at 09:40 on 2026-12-10, not from its briefs:**

  | slug | port | commits ahead | state |
  | --- | --- | --- | --- |
  | `labels-views-schema` | 3001 | 3 | `0512_views_expose_labels.sql` written, harness + decision file + test plan committed, `origin/main` merged in |
  | `bill-date-precision-app` | 3002 | 3 | import, form and lists all committed; 6 behind `main` |
  | `tag-links-shelter-subdomain` | 3003 | 0 | session open, nothing committed yet |

  All three are `HELD` by their own sessions. **Do not clear, sync or touch any of the three folders.**
- **Mode: he starts each batch.** The chain is OFF, by his decision and **for visibility, not because of
  the refusals**. Unchanged from `789`. **Nothing carried from yesterday** — if he wants a chain today he
  says "run the day".
- **Production: 511 applied, 1 pending (`0511_bill_date_precision.sql`).** Unchanged from `788` and `789`.
  **Do not re-offer the five he said "Not yet" to.**
- **The migration slot is HELD at `0512` by `labels-views-schema`, and the file now exists on that
  branch.** Nothing else may take a number until it merges. **This is the second plan running with one
  migration-carrying stream at a time, which is what the rule asks for and it has cost nothing.**

---

## THE BACKLOG MOVED UNDER THE PLAN OVERNIGHT, AND IT WAS A BACKLOG CHAT, NOT A STREAM

Three commits landed on `main` between 08:48 and 09:28 this morning, all backlog-branch work, none from a
stream. **Open items: 58 → 54.** The planning consequences are real, so read them before ordering
anything AI-shaped.

- **The AI family is now TWO stories, on Lutan's instruction** (`32376ddce`). He asked whether nine items
  should be a couple of stories with tasks, having seen an audit that found **eight conflicts across
  them**. `#z04wr` became *"Run our own AI model"* and absorbed `#xtrac`, `#dtcnv` and `#imatc`; `#wsadd`
  absorbed `#gwsmc` one day after it was split out. **Four of the eight conflicts were orderings crushed
  across items** — the purchase decision held twice, one copy blocked behind a measurement that had
  finished two days earlier. **So the four AI items `789` and `788` told you to plan as a quiet-PC batch
  are now ONE story with an ordering inside it**, and that ordering puts specification work **above** the
  buy decision. **Do not re-split them, and do not plan them by their old ids.**
- **Three carve-outs stayed their own stories, each for a stated reason:** `#slow5` (a vaccination
  sentence arriving as a death draft is a correctness defect and no purchase fixes it), and `#fchat`,
  `#ainav`, `#updct` (the only real user stories in the set). Each points at `#z04wr` **by item id, not
  by task number**, so the pointer cannot drift.
- **A claim I had written into a task as settled fact was downgraded to unmeasured** (`13c4e705a`):
  *"the Worker can never reach a Meshnet machine"* was `#z04wr`'s head billed as the one architectural
  fact worth not re-deriving, while a later passage in the same item says it is reasoned, not measured,
  and PR #1118 says so too. **Nobody has tested it, and the production-serving decision rests on it.**
  The head and the task now say so. **If you price serving from the Pi, that measurement is step one.**
- **`#z04wr` also had two abandoned hardware recommendations in its head** (16 GB, then 24 GB) against
  its own later conclusion of 32 GB at ~47,000 THB. Marked superseded in place. **Read that item from the
  tail, as the memory rule says.**
- **`#chpap` stays open** (`c904e6ad0`): the agreed wording now also goes on the public International
  adoption page, but a web page does not replace the Director's paper form, **and whether Lanna has
  written its own page is not readable from here** — the starter text only shows while a shelter has not.

**None of this is a licence to re-check the plan.** The day's nine were agreed and six have shipped; this
is context for the NEXT plan.

---

## NO MEASUREMENTS THIS EDITION, AND THAT IS THE COST TO NOTE

**Two editions in a row have deferred the same three streams.** `789` was written early at six streams
because he asked for it in the same message as batch 3's setup; `790` is written at zero because he asked
for it again before batch 3 merged. **Both were his call and neither is a fault** — but the arithmetic is
that batch 3's three readings are now owed to `791`, and the **per-file rate instrument from `789`
(~2,400 tokens per file plus the floor, for a mechanical call-site move with line numbers and a helper in
place) has not been tested once since it was derived.**

**`791` owes:** the three `stream-usage:` comments, a floor re-derived from them, and a verdict on whether
`labels-views-schema`'s band (185–225k) survived a stream whose work is **one migration plus a harness**
rather than a file count — a shape the per-file rate does not model at all.

**Read each merged PR for its `stream-usage:` comment BEFORE clearing its worktree.** `#2234` was lost
that way and had to be read out of a live session.

---

## HOUSEKEEPING THAT IS OWED, AND ONE FOLDER TO LEAVE ALONE

`node scripts/worktree.mjs list`, this morning:

- **Three `reserved` leftovers whose PRs merged yesterday** — `chip-line-international`,
  `labels-callers-rest`, `supplier-location-matching`, all `0` beyond `main`. `worktree.mjs done <slug>`
  each. **I left them deliberately: clearing goes after the list, and `done` can spend minutes deleting
  `node_modules` while a stream waits.**
- **One `STALE (not a repo)`** — `storage-figure-production`. `done` it or `git worktree prune`.
- **`claude/funny-thompson-hweq63` has no worktree, no merged PR, and one commit `main` lacks. DO NOT
  TOUCH IT.** `list` says so itself. It is not a leftover.

---

## STILL OWED FROM `789`, UNCHANGED

- **`#lnkbr` is open and already built.** Evidence in `789`: `send-email/route.ts` routes both a magic
  link and a recovery through `/auth/confirm`, which accepts `type === "recovery"`, and `completeSignIn`
  sends a recovery to `RECOVERY_LANDING`. It shipped with `#rstsk`. **Ticking it was offered and he moved
  on, so it is still untouched. Tick it when you next open the backlog, with that evidence.**
- **`#mulng`'s task order — view migration → readers → drop → the rest — is the useful part of that item.
  Do not re-derive it.** `labels-views-schema` is task 3.
- **`#bcats` stays blocked until `#bdate`'s app half merges**, which is `bill-date-precision-app`.
- **A count that needs production credentials or Google OAuth cannot be given to a worktree stream.** Band
  it as the planner's time.

---

## WHAT NOT TO RE-DERIVE

- **Three streams ≈ 2% of the weekly allowance, nine ≈ 6%.** Never gate his usage on it.
- **The list ends the turn.** Paperwork goes after it, never instead of it — including this file.
- **Measure the item, never read it.** This round the backlog chat proved it twice in one morning: a
  hardware recommendation and an architectural "fact" both failed on being read rather than measured.
- **A local model and a build cannot share this PC.** The AI story's measurement work needs a quiet slot,
  and that rule expires only when the model runs on another device.
