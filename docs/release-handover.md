# Release handover — after 0.55.2

This outranks nothing. `docs/release-procedure.md` is the runbook and
`docs/releases/2026-12-10-0-55-2.md` is what actually happened; this is the delta since the `0.55.1`
edition, and where the record already says something this cites it.

**`0.55.2` was a MINOR release that MAILED NOBODY**, on the instruction *"lets do a minor release, nop
email, take note of gaps in test"* — the same words as `0.55.1`. **32 PRs, seven notes, five
migrations, and his deploy took ONE press.** But **the release was STOPPED at the apply** by a
migration already on `main` that could not parse, and section 1 is the thing to read first.

## 1. A MIGRATION ON `main` COULD NOT PARSE, AND EVERY SIGNAL THE RELEASE READS WAS GREEN

`0512_views_expose_labels.sql` line 26 closed a function body with `$;` instead of `$$;`. **The UAT
dry run found it before anything was applied or deployed**, and the release was held and put to Lutan
rather than fixed quietly, per the runbook. He said *"Yes fix it"*; PR #2266 restored the character.

**Three things to carry, and the third is the one that will catch you:**

- **The runner distinguishes a broken file from a dependent one, and it did.** On a dry-run failure
  `apply-migrations.mjs` re-runs the file with every earlier pending file committed first. It answered
  *"Still fails with 0511 run first"*. **Read that line** — without it this looks exactly like the
  per-file-rollback artefact a release has usually just predicted.
- **The fix RESTORED an applied migration rather than altering one.** `git log -p` showed the second
  `$` was lost in `64e3d11b9` — *"0512 harness, decision file, test plan, backlog tasks"* — **after**
  the file had been applied to dev from the good commit. **A new `0516` would not have worked:** the
  runner applies in order and stops at the broken file, so nothing after it is ever reached.
- **NOTHING COULD HAVE CAUGHT IT, which is why `#mdryr` exists.** No CI job parses or runs migration
  SQL, and **`schema_migrations` records a FILENAME, NOT ITS CONTENTS** — so dev, which had been given
  the good version, went on reporting **516 applied, 0 pending and no drift** while `main` carried a
  file that could not parse. **Any edit to an already-applied migration has this shape.** `#mdryr`
  recommends a credential-free structural lint now and a per-migration checksum as the durable answer.

## 2. THE DRY-RUN DEPENDENCY METHOD NEEDS SPLITTING IN TWO. THIS IS THE REAL FINDING

Four editions have tracked the scan that predicts which pending files the dry run will fail. **This
release got BOTH halves of its prediction wrong, in opposite directions, and neither was bad luck.**
It predicted `0514` and `0515` would fail (they name `date_precision` and `bill_period`, columns
`0511` adds) and that `0511`–`0513` would pass. **After the fix, all five dry-ran `ok` on both
databases** and the dependency retry never fired.

- **Why `0512` failed:** the scan asks what each file *creates*, what it *writes*, and which
  identifiers a *later* file names. **It never asks whether the file PARSES.**
- **Why `0514` and `0515` did NOT fail — the durable half:** both are `language plpgsql`.
  **PostgreSQL does not resolve table or column names inside a plpgsql body at CREATE time**, only the
  plpgsql structure. So a missing column is simply not an error when the function is created.

**So, from now on:** a later file naming an earlier file's identifier **in a top-level statement** →
expect a dry-run failure and read it as the artefact (that was `0.54.2`'s real dependency). **Inside a
`plpgsql` body** → **expect NO failure**, and the real question is whether the function is *called*
before the column exists, which ordering and `check-release-order.mjs` answer, not the dry run.
**Keep writing the prediction before the run, and add "does each file parse?" to it.**

## 3. ONE PRESS: THE PRACTICE HELD, AND ONE THING WORKED AGAINST IT

`0.55.1`'s edition said the hold was never the control — emptying the queue before the cut is. **That
held again.** The backlog fold-in was done before the cut and had nothing to fold, no PR was open at
cut time, no session was messaged, and his log carried `deploy: checkout still the one cleared:
d030dfa70bf5, tree clean.` **`main` did not move once after the unblocking fix merged.**

**What cut against it, and it was this release manager's own doing:** filing `#mdryr` put a commit on
the `backlog` branch mid-release. Nothing merged it, so nothing moved `main` — but a daily sync during
the build would have refused the deploy. **File backlog items AFTER the deploy, not during it.** Say
the risk to him when handing the command over either way; that part was done.

## 4. A DEFERRED NOTE WAS PUBLISHED BECAUSE THE DEPLOY WAS ITS STEP

`release-mail-shared-layout` (#mhtml) withheld its note with the reason *"the mail only changes once a
release is deployed, which has not happened"*. **This deploy was that step**, so the reason died with
this release and the note was **added at the cut** rather than held a second time — `0.55.1`'s lesson
applied: withholding on a dead reason is as wrong as publishing early.

- **Tagged `admin: true`**, not left plain: the release announcement goes to admins and the trial
  notice to a product administrator, so a plain string would show it to every shelter user who will
  never receive either.
- **Adding a note means `--verify` needs a BUILT BASE** (`origin/main`'s file plus exactly that note).
  **Six releases running without one has ended** — read the runbook's paragraph on it rather than
  reading `[7 vs 6]` as a bad cut.
- **Five ledger answers, four of them changes:** `bill-date-precision-app` and
  `expense-less-precise-schema` settled (0514/0515 applied here), `release-mail-shared-layout` settled
  by writing its note, `supplier-locations-schema` settled (its app half shipped in this very range),
  `tag-links-shelter-subdomain` still waiting on the `tg.` host in Cloudflare.

## 5. ONE READING ANSWERS TWO DEFERRED NOTES, AND IT IS STILL OPEN

`wrangler secret list --env production`, 2026-12-10: **23 secrets, and neither `SEND_EMAIL_HOOK_SECRET`
nor `RESEND_API_KEY` among them.** So `/api/auth/send-email` refuses every call, Supabase still sends
the auth mail itself, and **both `auth-mail-hook` and `reset-link-real-flow` stay `waiting` on that one
pair.** Re-measure it rather than inheriting it; it is one command. **Setting those two secrets is NOT
a release's job** — nobody has asked, and whose hands it is in has still never been tested.

## 6. TEST GAPS: FIFTEEN PLANS, AND THE SECOND THEME IS NEW

Of 32 plans: **none `fail`**, every unticked line reasoned, `check-test-plan.mjs` **exit 0 across the
range**, **65 items awaiting a person**. Sixteen end `pending:`; one is `0.55.1`'s own paperwork, so
**fifteen are this release's.** The record lists all fifteen.

- **Thai, third release running, and now IN THE NOTES THEMSELVES.** Three plans wait on a Thai speaker
  reading new strings, and **four of the seven notes say so in their own text.** One gap, not four, and
  **no release can close it.**
- **NEW, AND A MINOR RELEASE CAUSES IT: two plans wait on a DELIVERED PRODUCTION EMAIL** —
  `release-mail-shared-layout` and `shelter-logo-mail-route`. **This release sent none**, so neither
  can be closed however well the code works. **Pair it with the `/releases` backlog in section 8: both
  wait on the same event, the next mailing release.**

## 7. WHAT IS SETTLED, SO DO NOT CARRY IT FORWARD

- **Both production zones purge with no hand step and exit 0 — fifth release running.** The caveat
  stays deleted. A real `NOT PURGED` or `REFUSED … 10000` still means what it says.
- **Streaks:** `audit:prod` exits 1 on the one registered `glob` advisory while `audit:register` exits
  0 (**9th**); no `wrangler.jsonc` var changed (**10th** — re-run after any merge touching
  `scripts/lib/runtime-config.mjs`).
- **`#ckast` is unfixed**: read `check-assets.mjs`'s EXIT CODE per clone, all three 0. **`--secrets` is not needed** (23 secrets, read from the Worker), and **attached hosts on production are TWO**, unchanged for three releases; `--plan` reads them free.
- **Three Server Actions keys, one per environment** (`cbd55beae8d8` / `ecc41837fc0b` /
  `cdeca9cbc4de`), unchanged. Compare **within** an environment only.
- **`checkout still the one cleared` is on the UAT and PRODUCTION logs and NOT on test's.** `--env test`
  is not guarded, which `check-release-guards.mjs` asserts. **Its absence on test is not a miss** — do
  not go looking for it there.

## 8. TWO THINGS THAT LOOK LIKE FINDINGS AND ARE NOT

- **The three clones' stylesheets are DIFFERENT SIZES** — production 99,987, test 100,051, uat 99,997,
  where `0.55.1` read 99,960 on all three. **Each environment bakes its own configuration, so the
  bundles genuinely differ.** The comparison that means anything is *identical to the build* **within**
  a clone, which passed on all three. A reader comparing records would take this for drift.
- **One of eight hosts answered `CF HIT` on the re-check straight after a purge-everything** —
  `lannacareforanimals.org`, **the same single host as `0.55.1`**, so it is a repeat rather than a
  one-off. Byte-identical to the build, so nothing is stale. Worth a line, not an investigation.

## 9. THE CODE-IDENTITY CHECK WAS NOT EXERCISED, FOR THE THIRD TIME

**`main` did not move once** after the unblocking fix merged: `d030dfa70` at every one of the six
builds, at the hand-over and after it. **No pair of SHAs to diff, so the property is satisfied
trivially.** `0.54.2` is still the last real pass of it. **Three releases running with nothing to
compare — do not report any of them as evidence the check works.**

## 10. THE OLDEST GAPS

- **101 notes across twelve releases have never been read on `/releases`** (94 before this one, plus
  seven). **This release mailed nobody, so it narrowed nothing.** The next MAJOR release is the next
  cheap chance, and `0.55.0` measured how cheap: its mail carried its own 15 and no others. **Say it
  that way.**
- **The four System status tiles from `0.51.0` are still unseen on production — ELEVENTH release.**
- **`check-translations-unlisted.mjs`'s multi-column blind spot is untouched**; no `_th` column was added (grepped). `0512` hands out an existing `_th` **alongside** a new `labels` jsonb, a different shape the check does not look at.
- **There is still no read-only check that reads the `shelters` table.** `0513` backfilled
  `shelters.number` and the runbook's before-picture could not be taken; its own `not null` and
  `unique` in the same transaction stood in. **The next `shelters` migration has the same gap.**
