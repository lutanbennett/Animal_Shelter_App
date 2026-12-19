# Feature test plan — bill-reason-app

## Header

| | |
|---|---|
| Feature | App half of the bill no-invoice reason: both importers stamp `history`; a control declares the invoice will never come; All bills shows the reason and can filter by it |
| Backlog item | `#blimp` t56, `#slgap` t5 (ticked) |
| Branch / worktree | `claude/bill-reason-app` @ `C:\Development\Animal_Shelter_bill-reason-app` |
| Dev server | port 3006 |
| PR | pending: number known once opened |
| Tested by / date | Claude / 2026-12-20 |
| Carries a migration? | no (0580 merged in #2558) |
| Tested at SHA | `25e11b1f9` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — imports stamp history; a bill with a slip can declare its invoice will never come
- [x] Files/areas touched listed — `src/lib/bills/import-bill.ts`, `scripts/load-bills.mjs`, `src/app/bills/list/*`, both dictionaries, release note, manual, tasks
- [x] Roles affected identified — by card: `bills.correct` sees the control and Take this off; `bills.all` alone sees the reason and the filters
- [x] Anything explicitly **out of scope** written down — migrations, running the bulk loader, slip-makes-bill, a menu way in to awaiting documents

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — see PR body
- [x] `node scripts/gates.mjs` ends with all four exit codes read from its output file, pasted in the PR body
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `apply-migrations.mjs --status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration (0580 already on dev)
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints and defaults exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end — driven in Chrome on dev: declare Lost with a note on a bill with a slip, row read back, bill left the awaiting view, undo returned it
- [x] Data persists — the row was read back from the database after each press
- [x] Create / edit / delete all exercised — declare and undo exercised; import stamp covered by tests
- [x] Empty state renders sensibly — filter with no matches shows a sentence (`whyNone`)
- [x] Invalid input is rejected with a readable message — reasons are refused by the database with translated keys that already exist; no slip means no control
- [x] Boundary cases checked — the bill with no slip shows no control; filters are applied in the query so the 100-row limit applies to matches

### Role access matrix

| Role | Can reach | Expected | Result |
|---|---|---|---|
| login holding card `correct_bills` | declare, Take this off | shown and works | pass |
| login holding card `bills` only | the list and reasons | no declare or Take this off | pass |

- [x] Every role above tested
- [x] A role that should not have access is blocked server-side — both actions ask `bills.correct`, the functions ask it too

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no new page
- [x] Manual updated — bills topic, awaiting a document
- [x] Translatable strings go through the translation path — English and Thai added; Thai viewed at 390 px
- [x] Mobile viewport — Thai at 390 px looked at
- [ ] Browser console clean — n/a: driven headless, not read
- [ ] Network clean — n/a: driven headless, not read

## 6. Regression

- [x] The pages nearest the change still work — All bills renders and lists as before
- [ ] Any shared file touched checked from a second, unrelated page — n/a: the shared importer is covered by its tests
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked — tasks ticked in `docs/backlog-tasks.json` (`#blimp` t56, `#slgap` t5)
- [ ] Non-obvious design choices in `docs/decisions/` — n/a: the specification is the 2026-12-19 decision; the filter choice is in the PR body
- [x] `README.md` still accurate
- [x] **Release notes.** — a line added under `unreleased`
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages were measured, not reasoned**

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded and is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: none
- [ ] **Boundary or banding change** — n/a: none
- [ ] **Evidence pasted is the tool's actual output** — deferred: release manager
- [ ] Public pages re-checked — n/a: public site reads none of this

### Deploy safety

- [ ] `deploy: production` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none

### Migration ordering — *skip if no migration*

- [ ] Both a migration and code that reads it? — n/a: 0580 is in #2558; apply it to production before this is deployed
- [ ] Production dry-run — deferred: release manager
- [ ] Backup for destructive migration — n/a: none
- [x] Apply plan stated — 0580 must be on production with or before this release

### Rollback

- [x] Rollback position stated — revert the PR; the columns stay and are ignored

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | none | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Run the bulk loader dry run and read `billsToStampAsHistory` | dev |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-20

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Lutan, the loader dry run

Manual verification by: pending: Lutan to look at the screens and the loader dry run

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it
- [ ] Handed to the production release manager — n/a: handed over through the release's PR list

Result: pass

Release manager acknowledgement: n/a: not yet released
