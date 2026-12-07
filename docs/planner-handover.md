# Planner handover — edition `783`, 2026-12-07

**A DELTA against `782`.** It covers **nine planned streams, all three batches of one plan, all merged
the same day, with a complete set of nine clean usage readings.** Zero PRs open at the time of writing.

**Nothing in `780`'s machine-load, Defender or archiving sections was re-measured, and neither `781` nor
`782` re-measured them; treat those readings as dated rather than disproved.**

---

## FOR YOUR FIRST TURN

- **PRODUCTION IS TWO MIGRATIONS BEHIND, AND THE FIGURE MOVED WHILE I WAS WRITING THIS LINE.**
  `node scripts/apply-migrations.mjs --status --env production`, 2026-12-07, against `origin/main
  a4d4d5a22`: **496 applied, 2 not applied — `0496_storage_allocation.sql` and
  `0497_uses_platform_storage.sql`.** `0496` came from `#2158` this morning; **`0497` arrived from the
  `storage-flag` branch about an hour later, while this edition was being drafted**, and my first
  version of this line said "one migration" because that was true when I measured it. **That is the
  lesson, not the number:** `782` exists because `781` led with a ten-migration figure that was hours
  old, and the same thing nearly happened again inside a single turn. **Re-run it yourself before you
  quote it**, and remember the runner applies everything pending, so "one migration" has been several
  before.
- **TODAY'S PLAN IS COMPLETE. NINE SET UP, NINE MERGED, NOTHING OPEN.** Batch 1 —
  `files-page-browser` **#2146**, `instrument-record-fix` **#2144**, `backup-path-guard` **#2145**;
  batch 2 — `shelter-trial-demo` **#2152**, `platform-rename-order` **#2150**,
  `google-ai-opportunities` **#2149**; batch 3 — `calendar-name-on-settings` **#2156**,
  `backup-folder-reachable` **#2157**, `files-storage-allocation` **#2158**. `.plan-day.md` holds the
  tables. **Nothing from this plan is resumable or owed; plan the next nine from the backlog.**
- **64 open items, each tagged and named** (`check-backlog-waiting: ok`). **No open PR.** The backlog
  page was republished at 64 with both sync directions zero first.
- **Lutan's own hands, and I checked each one rather than copying it forward:**
  - **`#bktok` — trash ONE folder.** `Backups` under **Production (lanna) / Admin** in the
    `cooperjaidee09` Drive. **The `Backups` folder at the top of that My Drive must NOT be touched: it is
    every current backup**, and the two have the same name. The other two parts of that item are done.
  - **The production Worker deploy**, by his standing instruction of 2026-10-02.
  - **`CLOUDFLARE_WORKERS_DOMAIN_TOKEN`, still set nowhere** (what `#shdom` and `#lcalg` wait on).
  - **The three Supabase auth mail templates.**
  - **`#acctm`'s Google account moves** — still not done. Measured 2026-12-07: the repository is still
    `lutanbennett/Animal_Shelter_App`, public, with the same six Actions secrets, so the GitHub move has
    not happened. **Cloudflare and Resend cannot be read from a worktree and are NOT established either
    way.** Its title had promised the moves *"on 2026-12-06"*; that is corrected, with the measurement in
    the body where the 320-character title limit requires it.
  - **`#qr3dp`'s print run, outdoor phone scan and weathered sample**, and the look at the MakerWorld
    licence page.
  - **`0496` and `0497` on production are NOT his.** `apply-migrations.mjs --env production` is the
    planner's, run **bare** (a `cd` prefix or a pipe and the classifier refuses it). Only the deploy is
    his. See `#stgpr`, which was written when only `0496` was outstanding and now needs `0497` beside it.
- **The release of `0.54.1` (#2154, #2155) is another chat's and I did not measure its deploy state.**
  Do not report it either way without reading it.

---

## THE BAND EXPERIMENT FIRED, 2 OF 2 — THE MOST USEFUL RESULT IN THIS EDITION

**The hypothesis, formed after batch 1 and written down before batch 3 was banded:** both quick wins came
in about 20k over a 143–170k band while the floor had risen about 14k, so **most of each overrun was the
floor and not the brief** — and the remedy was to raise the short rows, **not** to shift the table.

**Batch 3 was banded on that hypothesis**, at 150–180k and 160–195k instead of the table's 143–170k and
145–180k. **Both landed inside: 164,817 and 176,993.**

| row | table says | today's readings | proposed |
| --- | --- | --- | --- |
| Quick win (1–3 files) | 143–170k | 192,644 · 190,338 — both over ~20k | **185–215k** (two readings) |
| An AUDIT or REPORT, wide but shallow | 145–190k | 196,359 · 206,749 — both over | **180–215k** (two readings) |
| Ordinary well-briefed stream | 146–175k | nothing banded there today | **leave it** |
| Medium and above | — | #2146 inside, #2158 over 19k, #2152 over 22k | **leave it** |

**DO NOT SHIFT THE REST OF THE TABLE, and this is now the second day that distinction has held.** The
skill already records nine streams disproving the inference that a floor move implies a whole-table move;
today adds two more on the other side of it. **Each scale row was measured from actuals, and every actual
already contains whatever the floor was on its day.** Change the rows the evidence covers.

**The three that still overran are the biggest builds, and that is a briefing question, not a floor one:**
`shelter-trial-demo` +22k, `files-storage-allocation` +19k, and the two measurement streams. **Do not
raise effort to fix an overrun; the cure is a tighter brief.**

---

## THE FLOOR — 101.1–103.0k, and THREE streams landed on the same number

| stream | tokens | messages | floor |
| --- | --- | --- | --- |
| `files-storage-allocation` | 268,579 | 167,486 | **101,093** |
| `instrument-record-fix` | 192,644 | 91,177 | 101,467 |
| `backup-path-guard` | 190,338 | 87,989 | **102,349** |
| `calendar-name-on-settings` | 164,817 | 62,468 | **102,349** |
| `backup-folder-reachable` | 176,993 | 74,644 | **102,349** |
| `files-page-browser` | 246,602 | 143,941 | 102,661 |
| `shelter-trial-demo` | 282,386 | 179,361 | 103,025 |

**Seven of the nine; `platform-rename-order` and `google-ai-opportunities` posted figures but their
`messages` were not captured.** It was 87.2–91.6k on 2026-11-21, **so it has risen about 13k**, and
today's range is tighter than yesterday's 101.5–105.0k.

**Three streams landed on exactly 102,349** — different work, different band rows, different setup times —
and `instrument-record-fix` repeated 101,467 from a different stream the day before. **The skill says
record the repeats and OFFER NO CAUSE, so none is offered.** One coincidence to state as **unestablished,
never as a finding**: the auto-compact window on 1M models dropped to 400k on 2026-12-02. **Whether that
is related is not established.**

**Re-derive it tomorrow from tomorrow's complete set. Never carry it forward.**

---

## `782`'s CARRIED PROCESS FAULT WAS THE RIGHT FIX: 9 OF 9

`782` changed one word — **read a merged PR's `stream-usage:` comment when the PR MERGES, not when the
worktree is cleared.** Today **all nine comments were present and read**, several within minutes of
merging, and every merged worktree of batches 2 and 3 was cleared by its own session, often before this
planner looked. **Under the old rule several of those nine figures would have been lost**, exactly as
`#2140`'s was on 2026-12-06, when its session was gone before anyone read it.

`docs/decisions/2026-11-17-usage-comment-check-before-clearing.md` **still ties the read to clearing** and
is now worked around in prose by two editions running. It is worth correcting in the file.

---

## A BRIEF'S OPEN QUESTION BEAT A PLANNER'S GUESS — KEEP WRITING THEM AS QUESTIONS

**`#trial` was expected to need a migration and took none.** Its brief put the card question as a
*question* in the numbered deliverables — can a demo guest hold ordinary view cards, or does this need a
seventy-third card and therefore a migration? — rather than as a design. **The stream settled it the cheap
way**: `src/lib/auth/demo-guest.ts`, no new card, nothing for `check-cards-count.mjs` to assert, no
migration at all.

**This is the skill's rule paying for itself:** *"a brief that says what the planner has not established
gets corrected; one that asserts gets obeyed."* Had the brief asserted a card, the stream would have
built one.

**The same shape resolved a real collision in batch 3.** Both `#shqta` and `#calid` wanted a migration,
and **two in one batch is what broke CI on 2026-11-25** (#1880/#1881). The slot went to `#shqta`, where
the allocation column *is* the item; `#calid` was scoped to the path that needs no schema — hiding the raw
id while the connection is healthy, which is what Lutan actually complained about — and its stored-name
half was reported as needing the next slot. **Both shipped. Neither waited.**

---

## AND THE OTHER HALF OF THE SAME LESSON: WHERE MY BRIEF ASSERTED, IT WAS WRONG WITHIN THE HOUR

**`#2158` shipped and `#2159` corrected it about an hour later, and the cause was a line in my brief.**

The brief told the stream to read the allocation *"**only** when the shelter is on platform storage
(`uses_environment_google`)"* and offered `0467` and its unique index as the evidence. **The column
exists and the index exists, so the assertion looked measured.** What I never checked was whether it
still *identifies* the right shelter: `drive-move-to-platform-account.mjs` writes the moved shelter a
Google connection row of its own, so **the one shelter actually on the platform account read as being
on its own Google** — and would have been shown the whole account's figure, which is the exact fault
the item was raised to fix.

**The stream obeyed the brief, as it should have.** `#2159` replaced the guess with
`shelters.uses_platform_storage`, which the product administrator ticks on the console — whose storage
it is, is now **said rather than inferred**. Its migration header states that it chooses which figure
is shown, **grants nothing and is read by no upload**, so it is a display choice and not coded
security.

**Three things to take from it, and the first is the one that would have caught it:**

- **A column's existence is not evidence that it still means what it meant.** `0467` was true when it
  was written; the Drive move changed what the column implies, and nobody re-read it. **Name the
  column AND the question — "how does the app know whose storage this is?" — and let the stream settle
  it.**
- **It is the exact mirror of the section above.** `#trial`'s brief asked a question and the stream
  answered it more cheaply than I would have; `#shqta`'s brief asserted a mechanism and the stream
  built on it. **Same planner, same day, opposite outcomes, and the only difference was question
  versus assertion.**
- **`#stgpr` was corrected the same hour** and its production sequence changed shape, not just length:
  two migrations, **and a console tick that is Lutan's and that nothing else can do**, before the
  backfill.

---

## WHAT THIS EDITION CLOSES, AND ONE THING IT DOES NOT

- **`776`'s carry-over is DECLARED ABANDONED, with evidence.** It had been passed forward unread across
  **seven editions**. Read in full from `6156113ca` and checked line by line: the `0.52.0` deploy (we are
  on `0.54.1`), `#tstrm`, `#cpstr` and `#pcedt` are all **ticked**; the root-owned test deploy was
  **filed and ticked as `#tsrot`**; and the fourteen leftover worktrees are now two. **All six had closed
  themselves. Stop carrying it.** Reading it cost one `git grep` and four `grep`s, against seven editions
  of carrying a line that said *"read it or declare it abandoned"*.
- **The "99 stale `waiting:` tags" figure stays abandoned.** `check-backlog-waiting` reports 64 open
  items, each tagged and named. **Nobody established what the 99 counted. Do not quote it.**
- **STILL NOT VERIFIED, and I am being explicit that I did not check it: `781`'s seven stream findings.**
  `782` carried this unchecked too. **Today proves the check is worth running** — `#2158` re-reported the
  `check-shelter-export.mjs` fault, and it was already open as `#locwv`, so checking first stopped a
  duplicate. **Check before you re-file.**

---

## THREE FINDINGS FILED FROM THE MERGED PR BODIES

A stream can report; only the planner can file. All three went into **Architecture**, beside `#shqta`, by
a script that proved the section before writing.

- **`#stgpr` — the one that matters.** The storage gauge shipped and is correct on dev, but `0496` is
  unapplied on production and the backfill has never run, so **Lanna's tile under-reports**. It says so on
  its own face, and **the release note was correctly held back** rather than promising a figure that is
  not yet true (`docs/decisions/2026-10-11-release-note-truth-rule.md`). Three steps in order: apply
  `0496`, run the backfill with production values, **then** write the note.
- **`#stdrf`** — the figure only ever goes up. The backfill and the per-upload recording both add, so a
  file deleted by hand in Drive stays counted for ever. **Not urgent, nothing breaks**, and the item says
  to measure the drift before building anything.
- **`#bkprn`** — nothing prunes the local production dumps on his PC. **The local backup is deliberate and
  must not be "fixed" towards Drive**; this is accumulation only, and **those dumps are his files.**

**`#bktok` was also renamed** with `BACKLOG_RENAME_ALLOW=1`, deliberately: its old name said the backup
token could not see its folder, and since `#2157` it can. **The flag was read before it was taken** —
`docs/decisions/2026-11-23-backlog-names-on-the-backlog-branch.md` says *"a rename is still a decision
rather than drift"*, which is what this was.

---

## TWO READING FAULTS OF MINE, BOTH CAUGHT BEFORE THEY REACHED HIM

**Worth more than a clean report, because both are cheap to repeat.**

1. **I read an item from the Backlog worktree while it was three merged PRs behind `main`**, and nearly
   reported that `#2157` had failed to reword `#bktok`. It had reworded it, correctly, and re-tagged it
   `waiting:lutan` with a proof line. **`CLAUDE.md`'s "neither checkout is right until both directions of
   the sync have run" is usually read as a rule about publishing the page. It applies just as much to
   READING a single item.**
2. **The `commit-msg` hook refused a commit of mine that carried another session's uncommitted `#z04wr`
   reword**, and it was right to. **The shared Backlog worktree collects other sessions' half-finished
   edits**, and this is now the second day it has happened. **Commit theirs on its own, with attribution,
   then yours** — never bundle it under `BACKLOG_COMMIT_ALLOW_UNNAMED=1`, which is what the refusal
   tempts you towards.

---

## LEFTOVERS: NOTHING FOR THE PLANNER TO CLEAR

Every merged worktree of batches 2 and 3 was cleared by its own session. **Two remain and both are HELD by
live sessions — ask, do not tear either down:**

- **`export-db-route` (3002)** — another chat's, 3 ahead, 1 unpushed, session working. **Not this plan's.**
- **`files-storage-allocation` (3005)** — its session merged `#2158` and then moved on to a second
  branch, `claude/storage-flag`, **which merged while this edition was being written** and brought
  `0497_uses_platform_storage.sql` with it. **Neither branch is this plan's work beyond `#2158`, and
  neither is a leftover.** When I first read it the branch was 1 ahead with no PR, which is normally the
  finish-line fault; it was mid-flight, and waiting one turn before saying so was the right call.

---

## WHAT THIS EDITION DOES NOT CHANGE

The skill's hard sequence held on both setups: agreement, worktrees, briefs, `streams`, **then the list
and stop**. `.plan-day.md` was written in a later turn each time. **Nothing here revises a decision of
his.** The two mechanism changes recommended are: **raise the two short band rows** named above, and
**correct `2026-11-17-usage-comment-check-before-clearing.md` to say "at merge"**, which two editions have
now worked around in prose instead of fixing in the file.

**Streams covered by this edition:** `files-page-browser` (#2146), `instrument-record-fix` (#2144),
`backup-path-guard` (#2145), `shelter-trial-demo` (#2152), `platform-rename-order` (#2150),
`google-ai-opportunities` (#2149), `calendar-name-on-settings` (#2156), `backup-folder-reachable` (#2157),
`files-storage-allocation` (#2158). **All nine have figures. None is read next morning.** **PR #2159 is NOT among them and must not be counted**: it was a follow-up fix the `files-storage-allocation` session opened on a second branch, not a stream this plan created, and the 2026-11-20 rule is that only a planned stream counts (*"anything outside of your plan does not count"*). It posted no usage comment. Neither did `#2151`, `#2153` or the release pair `#2154`/`#2155`, all of which are other chats' work.
