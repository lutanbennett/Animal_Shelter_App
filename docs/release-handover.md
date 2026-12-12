# Release handover — after 0.56.0

This outranks nothing. `docs/release-procedure.md` is the runbook and
`docs/releases/2026-12-11-0-56-0.md` is what actually happened; this is the delta since the `0.55.2`
edition, and where the record already says something this cites it.

**`0.56.0` was a MAJOR release that MAILED**, on the instruction *"Let's do a major release, email to
be sent, take note of test gaps"* — both halves of his one question in his first message. **37 PRs,
ten notes, seven migrations, and his deploy took ONE press.** Two touches against a target of two.

## 1. READING THE DELIVERED MAIL CLOSED ONE GAP AND PRODUCED A FINDING NO CODE READING HAD

Four editions carried *"nobody has seen the new mail"* forward, because a release mailing nobody cannot
close it. **This one mailed, the mail was read in the inbox, and the two waiting plans got different
answers.**

- **`release-mail-shared-layout` is CLOSED.** The shared layout is in the delivered HTML, and the
  subject and sender are right: `[Production] LCA release 0.56.0: …` from *CooperJaidee Production*.
  **Third consecutive release with a correct `[Production]` subject**, so that caveat stays retired.
- **`shelter-logo-mail-route` is ANSWERED AND MUST NOT BE TICKED.** The mail wears `icon-192.png` —
  `MAIL_LOGO_PATH`, the **fallback** — while Lanna has a working logo (`/login` serves
  `/api/shelter-logo?v=1rqD…`, HTTP 200 image/png). **Cause, read from the code:**
  `scripts/deploy.mjs:657` and `worker/trial-notice.mjs:111` both pass the product mark and never call
  `shelterMailLogoUrl`/`chooseMailLogo`; the only caller that would is
  `src/app/api/auth/send-email/route.ts`, **which is dead because its two Worker secrets are absent.**
  So `src/lib/mail-logo.ts` is correct, tested and **unreached by every mail that gets sent.**
- **It is NOT a regression and no note is false** — `0.55.2`'s note promised the logo on **sign-in
  pages**, which is true. Filed with the Backlog session; not fixed here.
- **The lesson for the next mailing release:** read the delivered message, not the code. The code was
  right, the caller was the gap, and only the artefact showed it.

## 2. SIX OF SEVEN MIGRATIONS REACHED PRODUCTION BEFORE THE RELEASE. EXPECT THIS SHAPE AGAIN

At the cut, production had `0516`–`0521` already applied (12:50 UTC, hours earlier) and only `0522`
pending; UAT had all seven; dev had none. The cause is a stream's own pre-production gate
(`suppliers-unique-name` is told to apply `0521` immediately after merge, so a bulk load cannot create
duplicates) **plus the runner applying every pending file** — the documented *"one migration has turned
out to be several"*, seen from the other end.

- **The direction is safe** (schema ahead of code) and nothing was lost.
- **What it costs is the before-picture.** `0520` writes the permission catalogue, so `role-cells` and
  `role-cards` were the readings to take, and by the cut they could only be *after* readings. **Take
  them on UAT instead**, which is still pre-apply at that point — that is what this release did.
- **Read `--status` on all three databases at the pre-flight, not just production.** The three being in
  different states now happens, and it changes which file your apply step is even about.

## 3. THE DRY-RUN PREDICTION SPLIT WORKS. IT CAN STOP BEING RE-DERIVED

`0.55.2`'s edition split the prediction in two: a later file naming an earlier pending file's identifier
**in a top-level statement** → expect a dry-run failure; **inside a `plpgsql` body** → expect none.
**This release was the first to apply it in advance, and it was exactly right.** `0520` names
`voided_at` (a `0519` column) at six places, every one inside a `language plpgsql` body; **prediction:
no failure on either database. Outcome: all seven `ok` on UAT, `0522` `ok` on production, the
dependency retry never fired.**

**Keep the added question — *does each file parse?*** — and answer it from evidence: all seven were
already applied somewhere, and a file that cannot parse cannot be applied.

## 4. THE CHECKSUM LEDGER IS LIVE, AND IT ALREADY ANSWERS

`0518` shipped in this release, so `--status` now reports *every applied file with a recorded checksum
still matches* on all three databases. **519 rows on production and UAT carry no checksum** (applied
before `0518`) and are reported as a count, not a mismatch; `--backfill-checksums` would record them
once. **This is `#mdryr`'s durable half**: the `0512` shape — an edit to an already-applied file — would
now show in a status read instead of stopping a release at the apply.

## 5. ONE PRESS, AND THE HOLD IS WHAT MADE IT SAFE

`main` did not move once from the cut's merge to the end of verification. **The Backlog session was
asked to hold its `backlog` → `main` merges before the command went over, and released afterwards.**
It also had a 24-hour tunnel latency sample running, and was told unasked exactly which Pi services
this release restarted and that cloudflared was never touched. **Tell a peer what you did to its
measurement rather than leaving it to find a step in the data.**

**He paused the release himself once, and it was the right pause.** The Backlog session had flagged
that `0522` was merged but unapplied; he stopped the hand-over until it was read. It cost nothing —
this release's own apply had already closed it — and it is recorded as his judgement working, not as a
cost.

## 6. TEST GAPS: ELEVEN PLANS, AND THAI IS NOW FOURTH RUNNING

Of 37 plans: **none `fail`** (31 `pass`, 6 `pass with accepted defects`), every unticked line reasoned,
`check-test-plan.mjs --base d030dfa70` **exit 0 across the range**, **49 items awaiting a person**.
Twelve end `pending:`; one is `0.55.2`'s own paperwork, so **eleven are this release's.** The record
lists all eleven.

- **Thai, fourth release running, and the first one that MAILS it.** Three plans wait on a Thai speaker
  and **four of the ten notes say so in their own text**, so the admin reading the email reads the
  disclosure too. No release can close it.
- **`delete-stale-suppliers` waits on Lutan by design** and is the one genuinely destructive thing in
  the range: he reads the dry-run plan against his own instruction column before a row goes. Nothing
  was deleted by this release.
- **The Translations fix is proved at the database, not at the screen.** Pressing Save & approve on
  production is his hands (Google-only sign-in). **Six of the open rows are Lanna's own and should
  always have saved** — if one still refuses, `#trsav` reopens.

## 7. TWO THINGS THAT LOOK LIKE FINDINGS AND ARE NOT

- **`check-production.mjs translations-by-shelter` keeps exiting 1 after `0522`, with the same 26
  rows.** It counts rows in the `translations` **table** — the population at risk — while `0522`
  changes which rows the **view** lists. So it is a before-picture and **cannot verify the fix** from
  either side. Do not read an unchanged 26 as a migration that did nothing.
- **All three clones' stylesheets are 99,960 bytes this release.** `0.55.2`'s edition warned they are
  *different* sizes because each environment bakes its own configuration — so a reader comparing records
  would take equality for a mistake. The comparison that means anything is *identical to the build*
  **within** a clone, which passed on all three.

## 8. SMALL THINGS WORTH ONE LINE EACH

- **`docs/deferred-notes-settled.json`'s `since` is a COMMIT, not a date, and nothing checks it.**
  Setting it to today would silently stop every older plan being listed at future cuts. This release
  nearly did it and caught it by reading the committed file.
- **Three plans name harness `.sql` files that were never committed** (`bills-edit-schema`,
  `suppliers-unique-name`, `record-0-55-2`) — a warning, not a failure. **Third release running.**
- **A new MODERATE advisory, `terser` 5.0.0–5.51.2** (sourcemap `sourcesContent`), build-time through
  `@node-minify/terser`. Not gated, **not assessed** — a release is not the place for it.
- **Both comments citing `#trxsh` should read `#trsav`** (`scripts/lib/readonly-checks.mjs:811`,
  `src/lib/i18n/dictionaries/en.ts:9888`). Cosmetic. Filed, not fixed.

## 9. WHAT IS SETTLED, SO DO NOT CARRY IT FORWARD

- **Both production zones purge with no hand step and exit 0 — sixth release running**, and **the
  single-host `CF HIT` on the post-purge re-check did NOT recur** (all eight `CF MISS`).
- **Streaks:** `audit:prod` exits 1 on the registered `glob` advisory while `audit:register` exits 0
  (**10th**); no `wrangler.jsonc` var changed (**11th**); attached hosts on production are **two**
  (**4th**); `--secrets` not needed, **23 secrets** read from the Worker.
- **Three Server Actions keys, one per environment** (`cbd55beae8d8` / `ecc41837fc0b` /
  `cdeca9cbc4de`), unchanged. Compare **within** an environment only.
- **`checkout still the one cleared` is on the UAT and PRODUCTION logs and NOT on test's.** Its absence
  on test is not a miss.

## 10. THE CODE-IDENTITY CHECK WAS NOT EXERCISED, FOR THE FOURTH TIME

All six builds came from `eb2d4c5bd`. **No pair of SHAs to diff, so the property is satisfied
trivially.** `0.54.2` is still the last real pass. **Do not report any of these four as evidence the
check works.**

## 11. THE OLDEST GAPS

- **111 notes across thirteen releases have never been read on `/releases`** (101 before this one, plus
  ten). **This release mailed — and `0.55.0` measured how little that narrows: the mail carries its own
  notes only**, so ten of 111. Say it that way.
- **The four System status tiles from `0.51.0` are still unseen on production — TWELFTH release.**
- **The two auth-mail Worker secrets are still absent** (23 secrets, re-measured). They now have a
  second consequence: they are also why no mail reaches the shelter-logo chooser (§1).
- **There is still no read-only check that reads the `shelters` table**, and `0520` showed the
  permission-catalogue equivalent has the same problem once a migration lands early (§2).
- **`check-translations-unlisted.mjs`'s multi-column blind spot is untouched**; no `_th` column was
  added in `0516`–`0522` (grepped).
