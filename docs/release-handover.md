# Release handover — after 0.62.0

> **Before quoting this, check its edition against origin/main:** node scripts/check-handover-fresh.mjs

This outranks nothing. `docs/release-procedure.md` is the runbook; `docs/releases/2026-12-28-0-62-0.md` is what happened. **This replaces the `0.61.1` edition.** Figures are dated readings from 28 December: re-run before quoting.

## 1. BUILD UAT ON THE PI BEFORE PRODUCTION

`0.62.0` would not start on UAT: the app wrote files at start-up, and **UAT's service is the only one of the three that may not write to its own folder**. Test runs without that lock and passed. So UAT is the check, and production waits until UAT has started and draws its sign-in page in English, Thai and Lao (`.local/r0620/lang.mjs`, in the main checkout).

**Rolling UAT back takes three things**, not the one line the script prints: `git reset --hard <old sha>`, the old `.next` back in place, and an **empty `.next/cache` folder**, because the service refuses to start without it and the deploy may have pruned it.

**Never rehearse in the Pi's `/tmp`.** It is memory. Use a folder in the home directory.

## 2. READ THE WORKER'S DIFF, AND ANYTHING RUN AT START-UP

`git diff <last> HEAD -- worker/ next.config.ts`. The fault above was in a script `next.config.ts` runs, which no gate starts in a locked folder. The repo's lint still does not check for undefined names.

## 3. OPEN EVERY PAGE BEFORE YOU SHIP

- `.local/r0600/sweep.mjs.txt` (gitignored) in the main checkout, on the cut's own build. **It needs one repair before its next use:** each of its four tabs is reused, and one slow page puts that tab a page behind for the rest of the run (71 false failures). Open a new tab per page, as the retest did.
- Look for *couldn't load* in the text, not just the status code. Run nothing else beside it, and never while CI runs.
- `/platform` pages answer 404 on localhost by design, so the sweep does not cover them.
- Making it a permanent script has been put to Lutan twice. Do not ask again.

## 4. THE WORKER'S SIZE IS NO LONGER THE WORRY

23.2 of 64 MiB, from 48.0. `deploy.mjs` prints it, warns at 48 and stops at 56.

## 5. STILL OPEN

- **With the Pi bypassed, about 1 in 4 signed-in requests on the Worker fail** (error 1102). Older than this release, found by #2854, **already on the backlog, by Lutan's word on 28 December: do not ask again**. The nearest open task a search found is `#bslow` t11 (six production pages that gave no answer).
- `drive-links` has never reported itself on production.
- **Cashflow** still not measured signed in on production.
- **A real Pi outage has not been tried** with the new "Offline, read only" notice.
- Production's Pi service lacks the lock its committed unit file has. Since #2875 the app should start under it; not tried on production.
- A logo Worker deploy rewrites `logo-worker/wrangler.jsonc` and leaves the main checkout dirty, which refuses every app deploy. Put the file back; the id is not needed.
- **A note is owed at the next cut:** the shelter logo now loads quickly wherever an email is opened (`logo-store`, `lgcch-logo` in `docs/deferred-notes-settled.json`).
- The shelter's public website is still off, and the product site is locked. Both his call.

## 6. GAPS IN TEST — ASKED FOR AGAIN

24 plans in `0.62.0` are pending on a person or a later step, listed in the record; those of `0.61.1`, `0.61.0` and `0.60.0` were not re-read. **No Lao speaker has read any Lao**, and it now covers every phrase.

## 7. SETTLED — DO NOT RE-DERIVE

- `test-plan` is advisory, permanently; `audit` *skipped* is not a pass; merge on green on your own head commit.
- Ask about the **email**; the version and `major` follow from the answer. "Minor, no email" is the last number.
- Three emails, one skipped with `E_RECIPIENT_NOT_ALLOWED`: by decision, only Lutan's address is verified.
- `check-deployed-hosts.mjs` printing production sign-ups OFF and exiting 0 is correct.
- A blocked Cloudflare `beacon.min.js` in the browser console is known (`2026-10-07-csp-enforced.md`).
- Read `unreleased` for notes another PR has since made untrue. Correct them at the cut, and give `--verify` a `--base` holding exactly those corrections.
- `pgrep -f` over ssh matches its own command line, so it always finds "another build".
- After a refused upload, `--skip-build` on that environment's own build takes a minute instead of twelve.
- Tell the Planner and Backlog sessions to hold merges before the cut, and tell them when it is clear.
