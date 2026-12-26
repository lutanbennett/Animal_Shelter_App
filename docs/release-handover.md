# Release handover — after 0.61.1

> **Before quoting this, check its edition against origin/main:** node scripts/check-handover-fresh.mjs

This outranks nothing. `docs/release-procedure.md` is the runbook; `docs/releases/2026-12-26-0-61-1.md` is what happened. **This replaces the `0.61.0` edition.** Figures are dated readings from 26 December: re-run before quoting.

## 1. READ THE WORKER'S SIZE FIRST

`0.61.1` was refused by Cloudflare mid-release because its source map passed 60 MiB. That is switched off now. **The Worker itself has a hard 64 MiB limit and is at 48.0**, up from 44.0 at `0.60.0`. Each release's log prints it as `Total Upload` (KiB; the limit is 65,536). Before a cut that adds a language or many screens, bundle without uploading, in about 15 seconds, once a build exists:

`node node_modules/wrangler/bin/wrangler.js deploy --env test --dry-run --outdir .local/bundle --autoconfig false`

**Deploy the test Worker before starting the Pi builds if the size has jumped.** Here the Pi was already live on the new release when the Worker was refused. That did no harm, but it left the two a version apart for about an hour and a half.

## 2. READ THE WORKER'S DIFF

`git diff <last> HEAD -- worker/` took a minute and found a job that would have failed on every real run (#2810, fixed in #2823). Four green gates had missed it: **the repo's lint does not check for undefined names**, and `worker/index.mjs` cannot be imported by a test. Until that changes, read the diff.

## 3. OPEN EVERY PAGE BEFORE YOU SHIP

Headless Chrome signed in as Admin, on the release's own build, against dev data. 262 pages on `0.61.1`, none broken.

- The script is in the main checkout, `.local/r0600/sweep.mjs.txt` (gitignored); a retest of only the failures is `.local/r0611/retest.mjs.txt`. It sends the `x-shelter-id` header, without which every list is empty and proves nothing.
- Look for *couldn't load* in the text, not just the status code: a failed read answers 200.
- **Run nothing else beside it.** Starting the gates mid-sweep gave 19 false failures. Never while CI is running either: both use the dev database.
- Also drive each new thing with a login holding only its card: that is how the Bills-only gap in section 5 was found.
- Making it a permanent script has been put to Lutan twice. Do not ask again.

## 4. AFTER THE APPLY, ON ALL THREE DATABASES

Run the strict tenancy lint, and read the range for `drop function` before the apply: a dropped and recreated function loses its owner, and CI does not catch it (`0634`, last release). Clean this time.

## 5. STILL OPEN

- **A Bills-only login cannot open the Report explorer** (`routes.ts`, `/management/explorer`), nor can one holding only immunizations or prescriptions.
- **`holding-drain` is recorded but watched by nothing**; `drive-links` has never reported itself on production.
- **The small logo Worker (`#lgcch`) is on test only.** If the next release sends an email and it is not on production, the logo will be slow again. Production's is Lutan's.
- **Cashflow is slow** and still not measured signed in on production. If someone reports it failing, start with its forecast.
- **Origins has a card (`edit_origins`) that no role held** on 24 December. Not re-read.
- **The shelter's public website is still off.** His setting, his call.

## 6. GAPS IN TEST — ASKED FOR AGAIN

Eleven plans in `0.61.1` are pending on a person or a later step, listed in the record; the 25 from `0.61.0` and 22 from `0.60.0` were not re-read. **No Lao speaker has read any Lao**, and it now covers all of Management and Admin.

## 7. SETTLED — DO NOT RE-DERIVE

- `test-plan` is advisory, permanently; `audit` *skipped* is not a pass; merge on green on your own head commit.
- Ask about the **email**; the version and `major` follow from the answer. "Minor, no email" is the last number.
- A release mail skipped with `E_RECIPIENT_NOT_ALLOWED` is by decision: only Lutan's address is verified.
- `check-deployed-hosts.mjs` printing production sign-ups OFF and exiting 0 is correct.
- One deploy can carry two releases: `deploy.mjs` announces every major release the live Worker has not had.
- Deferred notes: write each answer in `docs/deferred-notes-settled.json` at the cut, or the next cut asks again.
- After a refused upload, `--skip-build` on that environment's own build takes a minute instead of twelve.
- Tell the Planner and Backlog sessions to hold merges before the cut, and tell them when it is clear.
