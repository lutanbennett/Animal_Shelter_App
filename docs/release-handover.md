# Release handover — after 0.63.1

> **Before quoting this, check its edition against origin/main:** node scripts/check-handover-fresh.mjs

This outranks nothing. `docs/release-procedure.md` is the runbook; `docs/releases/2026-12-30-0-63-1.md` is what happened. **This replaces the `0.63.0` edition.** Figures are dated readings from 30 December: re-run before quoting.

## 1. BUILD UAT ON THE PI BEFORE PRODUCTION

`0.62.0` would not start on UAT: the app wrote files at start-up, and **UAT's service is the only one of the three that may not write to its own folder**. Test runs without that lock and passed. So UAT is the check, and production waits until UAT has started and draws its sign-in page in English, Thai and Lao (`.local/r0620/lang.mjs`, in the main checkout).

**Rolling UAT back takes three things**, not the one line the script prints: `git reset --hard <old sha>`, the old `.next` back in place, and an **empty `.next/cache` folder**, because the service refuses to start without it and the deploy may have pruned it.

**Never rehearse in the Pi's `/tmp`.** It is memory. Use a folder in the home directory.

## 1b. NEVER `--secrets` ON PRODUCTION WITHOUT COMPARING NAMES

The runbook asked for it for `0.63.0`, and it would have sent six settings nobody meant to send, one of them pointing at an abandoned Drive folder. Push only the new names. The runbook now says how.

## 2. READ THE WORKER'S DIFF, AND ANYTHING RUN AT START-UP

`git diff <last> HEAD -- worker/ next.config.ts`. The fault above was in a script `next.config.ts` runs, which no gate starts in a locked folder. The repo's lint still does not check for undefined names.

## 3. OPEN EVERY PAGE BEFORE YOU SHIP

- `.local/r0630/sweep.mjs.txt` (gitignored) in the main checkout, on the cut's own build. It now opens a new tab per page. A page that lands on `/login` is a page to retest, not a fault.
- Look for *couldn't load* in the text, not just the status code. Several heavy pages at once time out on the small dev database; retest those alone. Run nothing else beside it, and never while CI runs.
- **Use `.local/r0631/sweep-relay.mjs.txt` instead of the older one**, and first ask the other sessions not to run `dev-signin.mjs admin`: every session shares that one login, and each run of it ends the others' sign-in. That is the likeliest reason two sweeps lost theirs. The relay also names the shelter on every request, which opens the `/platform` pages. As saved it reopens only the failed pages of an earlier run's JSON; for a first full pass, visit `stat` instead of `todo` and restore the loop to 3.
- One or two pages at a time. Three or more at once stalls the small dev database.
- Making it a permanent script has been put to Lutan twice. Do not ask again.

## 4. THE WORKER'S SIZE IS NO LONGER THE WORRY

24.0 of 64 MiB. `deploy.mjs` prints it, warns at 48 and stops at 56.

## 5. STILL OPEN

- **With the Pi bypassed, about 1 in 4 signed-in requests on the Worker fail** (error 1102). Older than this release, found by #2854, **already on the backlog, by Lutan's word on 28 December: do not ask again**. The nearest open task a search found is `#bslow` t11 (six production pages that gave no answer).
- **Read `drive-links` first next time**, with `check-production.mjs scheduled-writers` (`#stkjb` t2). It had no result a minute after this deploy, and a full pass takes 90 minutes to about five hours. `storage-recount` has now run: 1,974 files.
- The calendar queue is still 2, both past visits, and the task wants zero (`#stkjb` t1).
- **The pages that had stopped opening are timed in the database only** (record, first table). Nobody has reported opening Playing cards, Files, System status or Cashflow on production since.
- **A real Pi outage has not been tried** with the new "Offline, read only" notice.
- Production's Pi service lacks the lock its committed unit file has. Since #2875 the app should start under it; not tried on production.
- A logo Worker deploy rewrites `logo-worker/wrangler.jsonc` and leaves the main checkout dirty, which refuses every app deploy. Put the file back; the id is not needed.
- **The photo program (`logo-worker/`, `#phfst` t2) waits for a public website to open.** While both are closed it saves nothing, so do not ask Lutan to deploy it. When one opens: his deploy, timed, then the note *public photos load faster* (`phfst-cache` in `docs/deferred-notes-settled.json`). UAT still runs the logo-only version.
- The shelter's public website is still off, and the product site is locked. Both his call.

## 6. GAPS IN TEST — ASKED FOR AGAIN

Ten plans in `0.63.1` are pending on a person, nearly all a look on a phone or a read of the Thai, listed in the record; those of `0.63.0` and earlier were not re-read. **No Lao speaker has read any Lao**, and it now covers every phrase.

## 7. SETTLED — DO NOT RE-DERIVE

- `test-plan` is advisory, permanently; `audit` *skipped* is not a pass; merge on green on your own head commit.
- Ask about the **email**; the version and `major` follow from the answer. "Minor, no email" is the last number.
- Three emails, one skipped with `E_RECIPIENT_NOT_ALLOWED`: by decision, only Lutan's address is verified.
- `check-deployed-hosts.mjs` printing production sign-ups OFF and exiting 0 is correct.
- A blocked Cloudflare `beacon.min.js` in the browser console is known (`2026-10-07-csp-enforced.md`).
- Read `unreleased` for notes another PR has since made untrue. Correct them at the cut, and give `--verify` a `--base` holding exactly those corrections.
- `HEAD.lock: File exists` at the start of a Pi build: look for the lock and a git process first. On `0.63.1` both were gone within a minute and the same command worked; nothing was deleted.
- `--dry-run` failing one file and then printing *NOT a fault in …* is the runner proving it needs an earlier file.
- Asking for Lao shows English where a shelter has Lao switched off, so `lang.mjs` reading `lao 0` is right there.
- `pgrep -f` over ssh matches its own command line, so it always finds "another build".
- After a refused upload, `--skip-build` on that environment's own build takes a minute instead of twelve.
- Tell the Planner and Backlog sessions to hold merges before the cut, and tell them when it is clear.
