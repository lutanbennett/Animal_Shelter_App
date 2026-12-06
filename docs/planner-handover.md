# Planner handover — edition `782`, 2026-12-06

**A DELTA against `781`, written the same day.** It covers **nine planned streams, all three batches of
one plan, set up in one chat; six merged, three set up and not yet opened.** `781` was written mid-plan
and its lead item is now **false** — that correction is first below, because a planner acting on it would
offer Lutan a ten-file production run that is not needed.

**Nothing in `780`'s machine-load, Defender or archiving sections was re-measured, and `781` did not
re-measure them either; treat those readings as dated rather than disproved.**

---

## FOR YOUR FIRST TURN

- **⚠ CORRECTION, AND IT IS THE REASON THIS EDITION EXISTS EARLY: PRODUCTION IS NOT TEN MIGRATIONS
  BEHIND. IT IS CURRENT.** `781` leads with *"PRODUCTION IS NOW TEN MIGRATIONS BEHIND, UP FROM SIX"* and
  lists `0482`–`0491` as pending. **Measured 2026-12-06 with `node scripts/apply-migrations.mjs --status
  --env production`: 492 applied, 0 pending.** `0.54.0` closed the whole gap, `0489`, `0490` and `0491`
  included. **The only pending file now is `0492_resident_codes_per_shelter.sql`**, merged this afternoon
  and not yet applied. **Read it yourself before you quote it** — that is exactly what `781` did not do,
  and the figure was hours old when it was written.
- **TODAY'S PLAN IS COMPLETE AND BATCH 3 IS SET UP BUT NOT OPENED.** Nine items, three batches, one chat.
  **Merged:** batch 1 — `health-schedule-report` **#2128**, `adopter-account-record` **#2127**,
  `drive-sharing-live-tree` **#2132** (which carried **#2129** and **#2131** as well); batch 2 —
  `resident-codes-per-shelter` **#2135**, `upload-centre-multiple` **#2136**, `adopter-invitation`
  **#2137**, plus **#2138**, a follow-up that cleared a red check on #2137.
  **Set up, reserved, no session opened:** `third-language-read-path` (3003, holds the migration slot),
  `drift-guard-evidence` (3005), `kennel-tag-offer` (3006). **Do not re-plan them and do not re-brief
  them.** `.plan-day.md` holds the tables.
- **No open PR that this chat did not open.** 55 open items, each tagged and named
  (`check-backlog-waiting: ok`).
- **Lutan's own hands:** `0492` on production; the production **Worker deploy**;
  **`CLOUDFLARE_WORKERS_DOMAIN_TOKEN`, still set nowhere** (the whole of what `#shdom` and `#lcalg` wait
  on); the three Supabase **auth mail templates**; `#acctm`'s Google account moves; and `#qr3dp`'s print
  run, outdoor phone scan and weathered sample. **Plus one look in his own browser** at the MakerWorld
  model's licence page — see the `#qr3dp` note below, because it may decide what "both" can mean.

---

## THE ONE PROCESS FAULT WORTH CHANGING, AND IT COST TWO MEASUREMENTS TODAY

**The usage-comment-before-clearing rule assumes the planner is the one who clears. Today another chat
cleared batch 1's worktrees and archived its sessions before this chat read them, and two figures are
gone for good.**

Of the six merged streams, **four posted a `stream-usage:` comment** and they are durable on the PR:

| slug | tokens | messages | band | state |
| --- | --- | --- | --- | --- |
| `health-schedule-report` | 201,422 | 99,317 | 165–200k | **over the band**, `finished=yes` |
| `resident-codes-per-shelter` | 166,415 | 64,948 | 190–240k | inside, `finished=yes` |
| `upload-centre-multiple` | 161,851 | 56,861 | 130–165k | inside, `finished=yes` |
| `adopter-invitation` | `unmeasured` | `unmeasured` | 175–215k | **the stream's own tool read failed**, `finished=yes` |

**And two posted nothing at all: `adopter-account-record` (#2127) and `drive-sharing-live-tree` (#2132).**
The fallback is a live reading, and `mcp__ccd_session_mgmt__list_sessions` shows **neither session**
— both archived. **So those two are `unmeasured` permanently, and not through any stream's fault.**

- **The fix is one word in the skill: read the comments when the PR MERGES, not when the worktree is
  cleared.** The comment is durable; the live fallback is not, and the window between a merge and
  somebody else's tidy-up is minutes. `docs/decisions/2026-11-17-usage-comment-check-before-clearing.md`
  ties the read to clearing, which was safe only while the planner did both.
- **Do not count four of six as a complete set**, and do not fill the two gaps from their neighbours.
- **The measurement step itself is still tomorrow's**, by his once-a-day rule — these four figures are
  recorded here so tomorrow's planner reads them rather than re-deriving them, not as a band revision.

---

## TWO ITEMS WERE WRONG ABOUT THEIR OWN EVIDENCE, AND VERIFYING THE BRIEFS CAUGHT BOTH

The skill's *"READ THE DIRECTORY BEFORE YOU NAME A FILE"* rule is written for briefs. **Applied to the
items themselves it found two faults in one afternoon**, so it is worth doing at planning time and not
only at step zero:

1. **`#adsgn` gathered its central evidence on a path that does not exist.** It says gap (3), "there is
   no invitation", was established by searching *"`src/lib/email`, `worker/` and the notify paths"*.
   **`src/lib/email/` is not in this repo.** The real mail code is `src/lib/mail-sender.ts` and
   `src/lib/mail-layout.ts`. **Re-run against those, the conclusion held** — no adopter message of any
   kind — but it held by luck, not by method.
2. **`#adsgn` also claimed an invitation *"needs a role-less create path of its own"*. One already
   exists and the item does not name it.** `createAuthLogin()` in `src/lib/platform/create-login.ts`
   takes an email, makes a login, assigns **no role**, and says in its own comment that it *"touches no
   table, only the auth login"*. It is guarded by a product-administrator press at aal2, and it sets
   `MUST_CHANGE_PASSWORD` and an authenticator window — so it is **not** drop-in for an adopter. Both
   facts went into the brief as evidence with open questions, not as a design.

**The general lesson, and it is cheap: grep one path an item cites before you brief from it.** An item
that reasoned correctly from a search that could not have found anything reads exactly like one that
measured.

---

## HIS ANSWERS TODAY, SO NOBODY ASKS AGAIN

- **`#bvsch`, the health-schedule report: 14 days' grace.** A brand-new arrival is not called overdue for
  its first 14 days. **Written into the brief with the constraint that neither view knows the arrival
  date**, so it is applied in the page's own query by joining `residents.intake_date`.
- **`#qr3dp`, the kennel tags, two answers.** (1) His MakerWorld model takes **a typed URL**, not the SVG
  artwork — **so the per-shelter list is the product and the SVG is the fallback route's artwork.**
  (2) The offer is **both**: a 3MF for a shelter with an AMS printer **and** a documented single-colour
  fallback.
- **One thing the second answer does NOT settle, flagged in the brief rather than assumed:** the
  membership grants *"Commercial rights to sell physical prints"*. **That is not a right to redistribute
  the model file**, and MakerWorld answers automated fetches with HTTP 403, so the model's own licence is
  unverified. **The single-colour fallback is unambiguously ours to document; the 3MF route may not be.**

---

## TWO CARRIED ITEMS CLOSED THEMSELVES, AND ONE FIGURE NEEDS RE-DERIVING

- **`#lntgt` is TICKED** (`lint` at 299s). `781` listed it as owed and never planned. Stop carrying it.
- **`#syncr` is TICKED**, proved on two real guarded UAT deploys — so the planned `#drfts` + `#syncr`
  fold in batch 3 **is `#drfts` alone**, and the brief says so.
- **`#ecode` is TICKED** (PR #2039, short code `E12` ships), so `#qr3dp`'s *"do `#ecode` first"*
  instruction is already satisfied and `kennel-tags.mjs` already emits the short form.
- **"The 99 stale `waiting:` tags" cannot be current and the figure needs re-deriving before it is quoted
  again.** There are **55 open items**, and `check-backlog-waiting` reports every one tagged and named.
  **I did not establish what the 99 counted** — so treat it as an unmeasured number carried across four
  editions, not as a backlog of 99 edits.
- **`#acctm`'s title is no longer stale today and will be tomorrow:** it says he does the Google account
  moves *"on 2026-12-06"*, which is today. `check-stale-titles.mjs` names it and one other (line 301, the
  files-page item). **Two candidates, not a list of thirty.**

---

## STILL OWED, AND BE HONEST ABOUT WHICH OF THESE I CHECKED

- **`781`'s seven stream findings are still unfiled on the `backlog` branch.** **I did not verify this**
  — it is carried from `781`'s own words. Check before you re-file, or you will file them twice.
- **`776`'s carry-over, unread across six editions.** Read it or declare it abandoned in `783`.
- **(e) for this plan:** batch 2's three worktrees are merged leftovers and are **not yet cleared**
  (`resident-codes-per-shelter` 3002, `upload-centre-multiple` 3007, `adopter-invitation` 3008). **Their
  usage comments are already read and are in the table above, so clearing them loses nothing.** Batch
  1's were cleared by another chat. `shelter-leave-export` (3001) is another chat's — **leave it alone.**
- **The backlog page has not been republished since the morning sync.** `node scripts/gen-backlog.mjs .
  .local/backlog.html`, then the pinned artifact, with the `wfilter` / `data-wstate` / `class="nm"` grep
  proof. **He reads the backlog there, so it is stale to him right now.**
- **Merged PR bodies have not been read for findings outside their deliverable lists** — six PRs, and
  that is where the next batch's best stream usually comes from.

---

## WHAT THIS EDITION DOES NOT CHANGE

The skill's hard sequence held all day: agreement, worktrees, briefs, `streams`, **then the list and
stop**. `.plan-day.md` was written in the turn after each list. Nothing here revises a band, a decision
of his, or any instrument. **The only mechanism change recommended is the one in the usage section:
read the comment at merge, not at clearing.**
