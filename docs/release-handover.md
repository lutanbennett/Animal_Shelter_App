# Release handover — after 0.60.1

> **Before quoting this, check its edition against origin/main:** node scripts/check-handover-fresh.mjs

This outranks nothing. `docs/release-procedure.md` is the runbook; `docs/releases/2026-12-24-0-60-0.md` and `2026-12-24-0-60-1.md` are what happened. **This replaces the `0.59.3` edition.** Figures are dated readings from 24 December: re-run before quoting.

## 1. OPEN A PAGE BEFORE YOU SHIP. TWO RELEASES RUNNING BROKE SCREENS THAT EVERY CHECK PASSED

- **`0.59.2`** broke Feed Special Diets and blanked the enclosure on an animal's Edit page (a stray comma in a select list).
- **`0.59.3`** broke the animal page and its Edit page outright (a dropped column still selected). **It stayed broken on production for two days**, and the `0.59.3` record said the damage ended when the Pi build landed. It had not.

Gates, CI, guards and lints were green each time, and each record said *nothing signed-in was checked*. **That line is where the faults were.** What found them on `0.60.0`: headless Chrome signed in as Admin, on the release's own `next build`, against dev data, opening every page and following links to one or two examples of each dynamic one. About eight minutes for 248 pages.

- Use `signedInPage()` from `scripts/lib/driven-session.mjs` with `next start`, and add the `x-shelter-id` header (`DEV_SHELTER_ID`) to same-origin requests: `next start` does not send it, and without it every list is empty and proves nothing.
- Look for *couldn't load* in the text, not just the status code: a failed read answers 200.
- Timeouts while builds run are noise. Re-test those one at a time.
- **It is not a script in the repo.** Whether to make it one is Lutan's to say.

## 2. NEW IN THE RUNBOOK: `check-query-columns.mjs --env production`, AFTER THE APPLY

Section 5. It would have stopped `0.59.3`. Before the apply it lists what the pending migrations will add (25 on `0.60.0`); after, it must say every column exists. The stray comma is now caught in the test gate.

## 3. READ THE RANGE FOR PRs THAT SAY PRODUCTION IS BROKEN

#2674 said in its body that production *very likely* showed the broken animal page. It merged on 23 December, and nobody told Lutan until this release read its title a day later. **Skim the PR titles first, and if one repairs something already live, say so at once and get the Pi build out first.**

## 4. ONE DEPLOY CAN CARRY TWO RELEASES

If a fix follows before he has run his command, withdraw the command. The later deploy still announces the earlier major release, because `deploy.mjs` compares with what the live Worker reports.

## 5. GAPS IN TEST — ASKED FOR AGAIN

**22 of the 67 plans added in `0.60.0` are `pending:` on a person**, listed by name in that record. Several want only a look on a phone. `record-0-59-3` is one of them, so its five rows are still unpressed.

## 6. STILL OPEN

- **Two merged plans had blank header fields** (`logo-proxy`, `ostry-resident-story`), filled in the cut. `check-test-plan.mjs --finished` finds them; run it before the cut, because after it every ticked release note reads as an error.
- **Origins has a new card (`edit_origins`) that no role holds**, by the before-and-after card reading. Only an Admin sees the page until Lutan gives it to someone.
- **The Pi:** 15 GB of swap; three builds, none killed. `#pimem` is unchanged, and the unexplained stop of 22 December has not recurred.
- **The shelter's public website is still off**: signed out, `/adopt` and `/donate` redirect to `/login`. His setting, his call.
- The two auth-mail Worker secrets, the System status tiles unseen on production, and `supplier-fk-flag` were not re-tested.

## 7. SETTLED — DO NOT RE-DERIVE

- `test-plan` is advisory, permanently; `audit` *skipped* is not a pass; merge on green on your own head commit.
- Ask about the **email**; the version and `major` follow from the answer. *"Major, email to be sent"* was the middle-number bump again.
- `check-deployed-hosts.mjs` printing production sign-ups OFF and exiting 0 is correct.
- `release-prs.mjs` took over ten minutes this time. Start it early, in the background.
