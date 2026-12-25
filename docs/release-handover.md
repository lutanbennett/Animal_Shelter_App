# Release handover — after 0.61.0

> **Before quoting this, check its edition against origin/main:** node scripts/check-handover-fresh.mjs

This outranks nothing. `docs/release-procedure.md` is the runbook; `docs/releases/2026-12-25-0-61-0.md` is what happened. **This replaces the `0.60.1` edition.** Figures are dated readings from 25 December: re-run before quoting.

## 1. OPEN EVERY PAGE BEFORE YOU SHIP

`0.59.2` and `0.59.3` each broke screens that every gate, guard and lint had passed; `0.59.3`'s animal page stayed broken on production for two days. What finds them is headless Chrome signed in as Admin, on the release's own `next build`, against dev data, opening every page. 247 pages on `0.61.0`, none broken.

- The script used is in the main checkout, `.local/r0600/sweep.mjs.txt` (gitignored). It uses `signedInPage()` from `scripts/lib/driven-session.mjs` with `next start`, and adds the `x-shelter-id` header (`DEV_SHELTER_ID`), without which every list is empty and proves nothing.
- Look for *couldn't load* in the text, not just the status code: a failed read answers 200.
- Timeouts under load are noise. Re-test those one at a time.
- **Never while CI is running.** Both use the dev database: on `0.61.0` the sweep pushed the cut's `public-views` job past its 8-minute limit.
- Making it a permanent script has been put to Lutan twice. Do not ask again.

## 2. RUN THE STRICT TENANCY LINT AFTER THE APPLY, ON ALL THREE DATABASES

`0634` **dropped and recreated** `record_intake()`. A recreated function belongs to whoever applied the file, so it lost its `rls_definer` owner and could reach another shelter's enclosures. It was live on production for about 15 minutes; nobody admitted an animal in that time. `0638` repaired it.

- **CI does not catch this.** `check-tenancy-migrations.mjs` cannot tell a dropped-and-recreated function from a replaced one. Put to Lutan, not filed unless the backlog says so.
- **So read the range for `drop function` before the apply**, and check that each recreated function is given back its owner.
- **Read the nightly tenancy lint's result too.** It had gone red on dev three hours earlier and nobody had looked.

## 3. THE MIGRATION RUNNER WAS REFUSING EVERYTHING, AND IS FIXED

It passed every file name on one command line, which outgrew Windows' limit at 638 files. It now uses stdin (#2795). If it ever again says *every* file differs from `main`, the comparison is broken, not the files. Do not override it.

## 4. CASHFLOW IS SLOW

Its forecast hit the database's time limit twice under load, and takes 3.5 to 4.7 s signed in on dev. Production's forecast was the slower of the two with full access. **Not measured signed in on production.** If someone reports Cashflow failing, start there.

## 5. GAPS IN TEST — ASKED FOR AGAIN

**25 of the 63 plans in `0.61.0` are `pending:` on a person**, listed by name in the record. The 22 from `0.60.0` were not re-read. No Lao speaker has read any Lao, and it is in the language switch for everyone.

## 6. STILL OPEN

- **Origins has a card (`edit_origins`) that no role held** on 24 December, so only an Admin saw the page.
- **The shelter's public website is still off.** His setting, his call.
- The two auth-mail Worker secrets, the System status tiles on production, and `supplier-fk-flag` were not re-tested.

## 7. SETTLED — DO NOT RE-DERIVE

- `test-plan` is advisory, permanently; `audit` *skipped* is not a pass; merge on green on your own head commit.
- Ask about the **email**; the version and `major` follow from the answer.
- A release mail skipped with `E_RECIPIENT_NOT_ALLOWED` is by decision: only Lutan's address is verified.
- `check-deployed-hosts.mjs` printing production sign-ups OFF and exiting 0 is correct.
- One deploy can carry two releases: `deploy.mjs` announces every major release the live Worker has not had.
- `check-query-columns.mjs --env production` lists missing columns before the apply and must list none after.
- **Before the cut:** run `check-test-plan.mjs --finished` (after it, every ticked release note reads as an error), skim the PR titles for one that repairs something already live, and start `release-prs.mjs` early.
- Tell the Planner and Backlog sessions to hold merges before the Pi builds, and tell them when it is clear.
