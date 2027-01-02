# Release handover — after 0.65.1

> **Before quoting this, check its edition against origin/main:** node scripts/check-handover-fresh.mjs

This outranks nothing. `docs/release-procedure.md` is the runbook; `docs/releases/2027-01-02-0-65-1.md` is what happened. **This replaces the `0.65.0` edition.** Figures are dated readings from 2 January 2027: re-run before quoting.

## 1. BUILD UAT ON THE PI BEFORE PRODUCTION

`0.62.0` would not start on UAT: the app wrote files at start-up, and **UAT's service is the only one of the three that may not write to its own folder**. Test runs without that lock and passed. So UAT is the check, and production waits until UAT has started and draws its sign-in page in English, Thai and Lao (`.local/r0620/lang.mjs`, in the main checkout).

**Rolling UAT back takes three things**, not the one line the script prints: `git reset --hard <old sha>`, the old `.next` back in place, and an **empty `.next/cache` folder**, because the service refuses to start without it and the deploy may have pruned it.

**Never rehearse in the Pi's `/tmp`.** It is memory. Use a folder in the home directory.

## 1a. THE PI'S BUILD MEMORY IS SET BY THE SCRIPT NOW

Type nothing in front of `./scripts/pi/deploy-pi.sh`. Since #3068 it sets the limit itself, and all three `0.65.1` builds passed from a just-cleared cache, the case that failed before.

## 1b. NEVER `--secrets` ON PRODUCTION WITHOUT COMPARING NAMES

The runbook asked for it for `0.63.0`, and it would have sent six settings nobody meant to send, one of them pointing at an abandoned Drive folder. Push only the new names. The runbook now says how.

**List the names against what the release newly reads, every time.** `0.65.0` moved all email to Resend and production had no `RESEND_API_KEY`; no check said so. `/api/releases/mail-status` says whether a site can send (`hasKey`). UAT has no key **on purpose**: its database holds real people.

## 2. READ THE WORKER'S DIFF, AND ANYTHING RUN AT START-UP

`git diff <last> HEAD -- worker/ next.config.ts`. The fault above was in a script `next.config.ts` runs, which no gate starts in a locked folder.

**Read the build's own warnings too.** Since `0.64.0` one says the whole project is being traced into the output (that record, "New in this release"); still there on `0.65.1`. Look for it in the test or Pi log: Lutan's `tee` log does not show it. Nothing private was uploaded; the proof is the file list of `.open-next/worker-shrunk` (ten files) and `.open-next/assets`. While that warning is there, take that list after the test build, before UAT and production. It is for the planner to fix, not a release.

## 3. OPEN EVERY PAGE BEFORE YOU SHIP

- **Use `.local/r0640/sweep-relay-full.mjs.txt`** (gitignored, main checkout) on the cut's own build: copy it to `scripts/_sweep.mjs`, run it, delete it. It is a full first pass, two pages at a time, about five minutes, and it also asks for every download. A page that lands on `/login`, or that forwards while being read, is a page to retest, not a fault.
- Look for *couldn't load* in the text, not just the status code. Several heavy pages at once time out on the small dev database; retest those alone. Run nothing else beside it, and never while CI runs.
- First ask the other sessions not to run `dev-signin.mjs admin`: every session shares that one login, and each run of it ends the others' sign-in. With them holding, `0.64.0`'s sweep kept its sign-in throughout. The relay names the shelter on every request, which opens the `/platform` pages.
- One or two pages at a time. Three or more at once stalls the small dev database.
- Making it a permanent script has been put to Lutan twice. Do not ask again.

## 4. THE WORKER'S SIZE IS NO LONGER THE WORRY

25.1 of 64 MiB. `deploy.mjs` prints it, warns at 48 and stops at 56.

## 5. STILL OPEN

- **With the Pi bypassed, about 1 in 4 signed-in requests on the Worker fail** (error 1102). Older than this release, found by #2854, **already on the backlog, by Lutan's word on 28 December: do not ask again**. The nearest open task a search found is `#bslow` t11 (six production pages that gave no answer).
- **Photos to approve has never been tried at production's size since its fix.** It stopped the live site on the morning of 2 January with 324 pictures; dev only ever held 47. Ask Lutan how it went before anything else. If it is slow again, the cause is not the picture count alone.
- `drive-links` (`#stkjb` t2): 2,600 asked and 569 to go in the early afternoon of 2 January, so the first full pass should be over by the next release. Read it with `check-production.mjs scheduled-writers`. After that it asks Drive only for what changed (`0683`).
- **Origin photos filed before 31 December wait for approval** in Photos to approve, Origin media. None shows on the website until someone approves it.
- The platform wording queue holds 2,805 app lines on production and no screen shows it until `#y1dqu` t6.
- The calendar queue is still 2, both past visits, and the task wants zero (`#stkjb` t1).
- Nobody has reported opening Playing cards, Files, System status or Cashflow on production since they were fixed in `0.63.1`; they are timed in the database only.
- **`SEND_EMAIL_HOOK_SECRET` is absent from the production Worker**, so sign-in mail still comes from Supabase (`reset-link-real-flow`).
- Bot PR #3041 (an action version) is open. Put to Lutan once; do not ask again.
- **A real Pi outage has not been tried** with the new "Offline, read only" notice.
- Production's Pi service lacks the lock its committed unit file has. Since #2875 the app should start under it; not tried on production.
- A logo Worker deploy rewrites `logo-worker/wrangler.jsonc` and leaves the main checkout dirty, which refuses every app deploy. Put the file back; the id is not needed.
- **The photo program (`logo-worker/`, `#phfst` t2) waits for a public website to open.** While both are closed it saves nothing, so do not ask Lutan to deploy it. When one opens: his deploy, timed, then the note *public photos load faster* (`phfst-cache` in `docs/deferred-notes-settled.json`). UAT still runs the logo-only version.
- The shelter's public website is still off, and the product site is locked. Both his call.

## 6. GAPS IN TEST — ASKED FOR AGAIN

Five plans in `0.65.1` are pending on a person, and thirteen in `0.65.0`, each listed in its record. First to look at: Photos to approve (`approve-paging`), then `pgfx2-build`, whose clinic visit pop-up forms were opened and never saved. Earlier ones were not re-read. `cbcch-fill` waits on Lutan's check of a sample of 10 before past CBC results are saved to production. **No Lao speaker has read any Lao**, and it now covers every phrase.

## 7. SETTLED — DO NOT RE-DERIVE

- The four gates can be run as their four npm commands, types, lint and tests side by side and then the build: 7 minutes instead of 10. Read each one's own exit code.
- Checks on both databases, and the after-deploy checks, run side by side without trouble. Page sweeps do not: two pages at a time.
- **Read who each note is for before a release that mails.** A note about the CooperJaidee console is `platform: true`; marked `admin: true` it is mailed to every shelter's admins, who cannot open the page. Three were wrong on `0.64.0`, one on `0.65.0`.
- A new high advisory in the audit step stops the release until it is fixed or assessed. Four in `ws` were fixed inside the `0.64.0` cut.
- `test-plan` is advisory, permanently; `audit` *skipped* is not a pass; merge on green on your own head commit.
- Ask about the **email**; the version and `major` follow from the answer. "Minor, no email" is the last number.
- Five emails on a major: three to Lutan, two to the shelter's own Gmail. None is skipped since the move to Resend (100 a day, 3,000 a month, free). `E_RECIPIENT_NOT_ALLOWED` belongs to the old sender and should not appear.
- `check-deployed-hosts.mjs` printing production sign-ups OFF and exiting 0 is correct.
- A blocked Cloudflare `beacon.min.js` in the browser console is known (`2026-10-07-csp-enforced.md`).
- Read `unreleased` for notes another PR has since made untrue. Correct them at the cut, and give `--verify` a `--base` holding exactly those corrections.
- `HEAD.lock: File exists` at the start of a Pi build: look for the lock and a git process first. On `0.63.1` both were gone within a minute and the same command worked.
- `--dry-run` failing one file and then printing *NOT a fault in …* is the runner proving it needs an earlier file.
- Asking for Lao shows English where a shelter has Lao switched off, so `lang.mjs` reading `lao 0` is right there.
- `pgrep -f` over ssh matches its own command line, so it always finds "another build".
- After a refused upload, `--skip-build` on that environment's own build takes a minute instead of twelve.
- Tell the Planner and Backlog sessions to hold merges before the cut, and tell them when it is clear.
