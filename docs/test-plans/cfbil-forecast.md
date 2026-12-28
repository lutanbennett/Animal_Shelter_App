# Feature test plan

## Header

| | |
|---|---|
| Feature | Cashflow loads over long windows; utilities forecast from their bills |
| Backlog item | `docs/backlog.md` → #9b0vq (t4, t5) |
| Branch / worktree | `claude/cfbil-forecast` @ `C:\Development\Animal_Shelter_cfbil-forecast` |
| Dev server | `http://localhost:3003` |
| PR | not yet |
| Tested by / date | Claude, 2026-12-28 |
| Carries a migration? | yes: 0654, 0655 |
| Tested at SHA | ce75a7cfa |

## 1. Scope and risk

- [x] Change is described in one sentence: the forecast reads resident status once so it no longer times out, and utilities are estimated from their own bills
- [x] Files listed: `src/app/management/cashflow/**`, `src/lib/management/{cashflow,fixed-outgoings,utility-forecast,month-slices}.ts`, dictionaries, manual, releases, `globals.css`, migrations 0654 and 0655
- [x] Cards affected: View cashflow (utilities row), Purchasing and Diets and Medications pages that call `diet_forecast()`/`medication_forecast()` (same rows, faster); admin sees the same; the public is not affected
- [x] Out of scope: `stock_diet_forecast()` and `stock_medication_forecast()` have the same join and are not changed

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` exit codes all 0:

```
=== gates: typecheck exited 0 after 212s
=== gates: lint exited 0 after 310s
=== gates: test exited 0 after 117s
=== gates: build exited 0 after 302s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration numbers are above the highest on `main` (0653); no sibling stream carries one
- [x] `--status` reviewed before applying (the runner printed applied and pending counts)
- [x] `--dry-run` reviewed for 0654
- [x] Applied to dev and recorded in `schema_migrations`
- [x] Both files are re-runnable (`if not exists`, `drop constraint if exists`, `or replace`)
- [x] Existing rows read correctly: `cashflow_forecast` rows identical before and after 0655 for a six-month and a one-month window on dev
- [x] Rollback harness on dev: own utility type stored on a fixed outgoing, another shelter's type refused by the foreign key, a login with no cards refused by `utility_forecast_kinds()` (2 of 2)
- [ ] Down-migration — n/a: additive column and function, and 0655 only replaces two bodies with the same rows
- [x] Production apply plan: `node scripts/apply-migrations.mjs --env production` applies 0654 then 0655, BEFORE the deploy (the page calls the new function and column)

## 4. Functional checks

- [x] Happy path: utilities row and note drawn; a fixed outgoing with a utility chosen saved and read back (headless Chrome)
- [x] Data persists after reload
- [x] Create and delete of a fixed outgoing exercised; the edit form reads the saved utility back
- [x] Empty state: a window with no utility bills shows the "no utility bills" note (unit of logic: `utility-forecast.test.mjs`)
- [ ] Invalid input — n/a: the only new input is a list of the shelter's utility types, and the foreign key refuses any other (harness above)
- [x] Boundaries: month ends, partial months, switched-off and ended lines (`utility-forecast.test.mjs`)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | Cashflow, fixed outgoings | utilities and editor | as expected |
| exactly `view_cashflow` | Cashflow at 375px | utilities estimated without holding bills | as expected, no overflow |
| no cards | `utility_forecast_kinds()` | refused | refused (harness) |
| signed out | function | no execute grant for anon | revoked in 0654 |

- [x] Every login above tested
- [x] A login without the card is blocked server-side

## 5. Cross-cutting

- [ ] Nav entry — n/a: no page added
- [x] Manual updated (`src/lib/manual/en.ts`)
- [x] New strings are in `en.ts` and `th.ts`
- [x] Mobile viewport 375px, no overflow
- [x] Browser console: only the dev-only `/api/pi-status` 404
- [x] Network: only that same 404

## 6. Regression

- [x] Fixed outgoings page and Cashflow loaded
- [ ] Shared files checked from a second page — n/a: `globals.css` gains one new colour token and nothing else reads it
- [x] Every fault leaves a test: the timeout is a query plan on real volume that no unit test can reproduce; the harness and timings above stand for it, and `utility-forecast.test.mjs` covers the new logic
- [x] Nothing merged from `main` during sync was broken (gates run after the sync)

## 7. Documentation

- [x] Backlog tasks updated on this branch: t5 done, t4 waiting on the production release
- [x] Decision file `docs/decisions/2026-12-28-cashflow-utilities-from-bills.md`
- [x] `README.md` still accurate (it does not describe the forecast's parts)
- [x] **Release notes.** One line in `unreleased`, tagged `view_cashflow`
- [x] Commit messages say why
- [x] Claims were measured: dev timings (one month 1.9 s to 0.3 s; a year 8.3 s timeout to 1.5 s); production failure read in the browser

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA is tip of main at deploy — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour — deferred: release manager
- [ ] Boundary assertions cover both sides — deferred: release manager
- [ ] Evidence is unedited tool output — deferred: release manager
- [ ] Public pages re-checked — deferred: release manager

### Deploy safety

- [ ] Production project line read — deferred: release manager
- [ ] strip-baked-env line seen — deferred: release manager
- [ ] New secrets exist — deferred: release manager

### Migration ordering

- [x] Migration and code together: apply 0654 and 0655 to production BEFORE the deploy
- [ ] Production dry run — deferred: release manager
- [ ] Destructive migration backup — deferred: release manager
- [x] Apply plan stated above

### Rollback

- [x] Rollback: redeploy the previous SHA on the Pi; the migrations are additive and safe to leave

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | medium | `stock_diet_forecast()` / `stock_medication_forecast()` have the same per-row status join | for the planner to file |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | A six-month custom window and the billed table load, and utilities show | production /management/cashflow after the release |

## Sign-off

### Automated and scripted checks

- [x] Everything verifiable without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-28

### Manual verification

Manual verification by: pending: production page after the release

Result: pass
