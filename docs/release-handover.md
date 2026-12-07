# Release handover — after 0.54.1

This outranks nothing. `docs/release-procedure.md` is the runbook and
`docs/releases/2026-12-07-0-54-1.md` is what actually happened; this is the delta since the `0.54.0`
edition, and where the record already says something, this cites it.

**`0.54.1` was a MINOR release that MAILED NOBODY**, on Lutan's instruction *"Let's do a minor release,
no email take note of gaps in test"* — both halves of the one question the runbook reserves for him,
answered unprompted in his first message. **29 PRs, five notes, four migrations, no email, ONE touch
from him. Read section 1 first: it is a hole in the release-note machinery, not a one-off.**

## 1. A DEFERRED NOTE WHOSE STEP CLOSES IN A LATER RELEASE IS INVISIBLE TO EVERY LATER CHECK — `#dfnrg`

**The last edition told the next release manager it owed a note. It could not be written, and the reason
is structural rather than anybody's slip.**

`docs/test-plans/trial-host-actions.md` answered its release-notes line *`n/a: not live until the
production Worker deploy`*. That step closed when **`0.53.1`** was deployed. But
`check-deferred-notes.mjs` reads only the plans **in the release being cut**, and that plan sits in
`0.53.1`'s range — so `0.54.0` could not see it, `0.54.1` could not see it, and **no future cut ever
will.** The note has been owed since 2026-12-05.

**Two correct rules compose into a hole:** `2026-10-11-release-note-truth-rule.md` rightly defers a note
until its step closes, and `2026-10-28-release-note-guard.md` rightly refuses to let a cut skip the
question — but only for its own PRs. **Nothing looks again afterwards.**

**Why `0.54.1` did not just write it, which is a decision and not an oversight:** by the time this
edition's predecessor was read, the cut had merged and three builds were running off it. Amending a
published entry then would make what is deployed disagree with what the file says — the exact failure
`--verify` exists to prevent. **Filed as `#dfnrg` with three options and a recommendation (a ledger of
answered plans, so an unanswered one keeps reappearing).**

**WHAT THE NEXT RELEASE MANAGER SHOULD DO, AND IT IS NOT "WRITE THE NOTE":** `#dfnrg` carries a one-word
question for Lutan — is that note still worth writing, or stale now that two of `0.54.0`'s own notes
told Admin about the trial console presses? **Do not quietly inherit it a third time.** If it is still
wanted, it needs a small PR adding the line to `unreleased`, which is how a deferred note is supposed to
land anyway.

## 2. STEP 0 NAMES THE RECORD AND NOT THE HANDOVER — WHICH IS WHY (1) WAS FOUND TOO LATE

`docs/release-procedure.md` §0 says *"read `docs/releases/<most recent>.md` end to end"* and stops there.
**The owed note lived in the handover**, read only after the cut had merged. **Had the handover been read
first, the note could have gone into the cut** and section 1 would be a closed item rather than a filed
one. **The handover is the one document whose entire purpose is to carry work forward**, so it belongs in
§0 beside the record. `0.54.1` added that line to the runbook in its record PR, under paperwork rule 4
(*promote the durable thing once rather than recopy it*). **If a later edition finds §0 naming only the
record again, that line was lost in a merge** — put it back rather than re-deriving this.

## 3. THE DRY-RUN PREDICTION METHOD WAS CORRECTED AND IT HELD — ONCE

The last edition's fix was one word: *identifiers, not objects*. `0.53.1` predicted three failures and
got one; `0.54.0` predicted zero, got one, and called it *"MEASURED"* when it was not — because its grep
asked after tables, views and functions and `0486` failed on a **column** that `0484` adds.

**`0.54.1` made the prediction that way, over `0492`–`0495`'s identifiers including columns, and wrote it
into the cut's test plan so it could be wrong in writing. Zero predicted, zero observed, on both
databases.** **One release is not a vindicated method** — this release's four migrations happened to
have no cross-file dependency at all, so the method was exercised rather than stressed. **Keep writing
the prediction down before the dry run**, and keep it the safe way round: over-predicting pre-excuses a
real failure.

## 4. A DATA FILE HAD TWO ENTRIES FOR ONE ITEM, AND THE STALE ONE WAS WINNING

`docs/backlog-names.json` held **`#shkey` twice** — *"Leaving shelter gets plain files"* added at the top
on 2026-12-07 by the stream that superseded the key approach, and *"Shelter-held export key"* near the
bottom from 2026-12-05. **`JSON.parse` keeps the last**, so `gen-backlog.mjs` and the backlog page Lutan
reads showed the **superseded** name for an **open** item.

**It was found by accident** — a rewrite collapsed the duplicate and the diff showed a name changing that
nobody had edited. Fixed on the `backlog` branch; `check-backlog-waiting.mjs`'s rename lock correctly
refused it, and `BACKLOG_RENAME_ALLOW=1` was set only after reading that it suppresses that one check and
nothing else.

**The general shape, worth more than the instance: a checker that validates the PARSED file cannot see a
duplicate key, because parsing is what hides it.** Three checks read that file and all three passed
throughout. **If a name on the backlog page ever looks out of date, check for a duplicate key before
assuming the item was never renamed.**

## 5. WHAT IS SETTLED, SO DO NOT CARRY IT FORWARD

- **All three mail shapes are now on the record. Stop re-deriving any of them.** A MAJOR cut's mail is a
  **presence with a control** (`0.53.0`, `0.54.0`); a minor's silence is an **absence with a control**
  (`0.52.1`, `0.53.1`, `0.54.1`). `0.54.1` also proved the absence a **second time, independently**, at
  deploy time: `--plan` printed *major releases new since 0.54.0: none* from the deployed file rather
  than from the cut. **That second reading costs nothing and is worth keeping.**
- **`--verify` needed NO built base again — third release running**, because the cut added no note. The
  warning still stands for the release that publishes an owed one.
- **`audit:prod` exits 1 and the release is still clean, FIFTH release running.** `audit:register` exits
  0 on the same one advisory (`glob`, `GHSA-5j98-mcp5-4vw2`). **New this edition:** the counts differ —
  **four `high` entries against one advisory** — because npm counts each package in the chain. Read from
  `npm audit --json`; **it is not a discrepancy to reconcile by hand.**
- **No `wrangler.jsonc` var changed, SIXTH release running**: nothing went live at a Pi build, so
  `#flrwh`'s shape could not occur. Measured.
- **The test plans and the gate held, four releases running.** 29 plans, every one with a `Result:` (20
  `pass`, 9 with accepted defects, none `fail`), every unticked line reasoned, `check-test-plan.mjs`
  exits 0 across the range.
- **PRODUCTION'S TWO VERSION ENDPOINTS DISAGREE BY ONE DEPLOY, AND THAT IS CORRECT.** After the
  production Pi build, `/api/version` answered **0.54.1** while `/api/releases/current` answered
  **0.54.0**, its own header saying `x-lanna-served-by: worker`. The Pi serves the app; that one route is
  the Worker's, and the Worker is Lutan's step. **Read `/api/version` for what users are getting.**
  **This is ALREADY in the runbook, §7 *Verify*, which says it plainly and even names the window.**
  It was re-derived here only because §7 was read after the reading was taken rather than before it —
  which is its own small lesson: the runbook had the answer and the time to find it was earlier.
- **A DATED RUNBOOK CAVEAT HAS GONE STALE, AND IT IS THE KIND THAT WASTES A RELEASE MANAGER’S TIME.**
  §6 says to expect `purge-cache.mjs --env production` to **exit 1** because production’s purge token
  cannot see the `cooperjaidee.org` zone, and to purge that zone by hand. **It purged both zones itself,
  exit 0, no hand step.** Either the token was widened or the zone id was added since 2026-11-27.
  **Not edited, deliberately:** the right change is deleting a dated caveat and one reading is thin
  evidence. **If your purge also exits 0, that is the new normal — do not go hunting for what it missed;
  delete the caveat and cite two releases.**
- **#2126’s end-of-build checkout re-check IS EXERCISED NOW, on production only.** It shipped in this
  release’s own range and fired on Lutan’s deploy the next day: `checkout still the one cleared:
  e50a394e7e1c, tree clean.` It is a **no-op on test and UAT** because it is gated on `approvedHead`,
  which only the production guard sets — so its absence from those two logs is correct, and a release
  manager grepping for it there will find nothing. (This record first claimed it passed on both; the
  grep that found nothing is what corrected it.)
- **`attached hosts re-asserted as --domain:` CARRIED A HOST FOR THE FIRST TIME**, on production only:
  `trial-1.cooperjaidee.org (1 flagged in shelter_hosts)`, against `none (0 flagged)` on test and UAT.
  That is the trial shelter’s own address, which exists on production and nowhere else. **Expected, and
  worth knowing before you meet it**, because that line has read `none` on every release until now.
- **`#syncr` is ticked and the two-press cost did not recur.** `0.54.1` cost him **one** touch, the
  production Worker deploy, which is the runbook's target.

## 6. THE OLDEST GAP GREW, AND THE CHEAP MOMENT HAS PASSED

**Seventy-three release notes have never been read on `/releases`**, eight releases deep, last read at
`0.49.3`. **`0.54.0` was the one release that could have closed it cheaply and did not** — it mailed, and
reading the eleven notes in the delivered message would have counted. **`0.54.1` mails nothing by
design**, so the only route now is somebody opening the page. Every later minor release has the same
problem, so **this does not get cheaper by waiting**; the next MAJOR release is the next cheap chance.

Carried unchanged and still true: the four System status tiles from `0.51.0` have not been seen on
production (**seventh** release), and `check-translations-unlisted.mjs`'s multi-column blind spot is
untouched — no file in this release added a Thai column, so nothing new was hidden and nothing was fixed.
