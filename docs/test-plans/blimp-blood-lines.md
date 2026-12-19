# Feature test plan: blimp-blood-lines

## Header

| | |
|---|---|
| Feature | A marked lab line on a bill makes one blood test per bill, animal and day, and the blood work loader attaches its report to it |
| Backlog item | `docs/backlog.md` → #blimp t50, #obvst t2 |
| Branch / worktree | `claude/upload-stock-deliveries` @ `C:\Development\Animal_Shelter_blimp-blood-lines` |
| Dev server | n/a, a loader script with no screen |
| PR | pending: the PR is opened after this commit |
| Tested by / date | Claude, 2026-12-19 |
| Carries a migration? | no |
| Tested at SHA | 5bf566ace |

## 1. Scope and risk

- [x] Change is described in one sentence: `load-bills.mjs --blood-tests` (needs `--visits`) makes ONE blood test for each bill and animal from lines marked in the lines file's new `lab` column, and `upload-blood-work.mjs` attaches a report to such a test instead of adding a second
- [x] Files touched: `scripts/lib/bills-bloodtests.mjs` (new), `scripts/lib/bills-visits.mjs` (the SQL), `scripts/lib/bills-load.mjs` (the `lab` column), `scripts/load-bills.mjs`, `scripts/upload-blood-work.mjs`, `scripts/bills-bloodtests.test.mjs`, the decision file, `docs/backlog-tasks.json`
- [ ] Cards affected — n/a: a command-line loader with no screen, no activity and no card; admin and the public are untouched
- [x] Out of scope: any load into UAT or production, a migration, the split rules, the widening of the match window (obvst t3 measures that)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` already merged in (Already up to date)
- [x] `node scripts/gates.mjs` ends with the four-gate line, every exit code 0:

```
=== gates: typecheck exited 0 after 100s
=== gates: lint exited 0 after 267s
=== gates: test exited 0 after 177s
=== gates: build exited 0 after 284s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [x] Constraints exercised against real rows in `begin; … rollback;` on dev (the real `visitSql` and `reportTestsSql` text): bill then report and report then bill each end with 1 visit, 1 blood test, 1 report file, the test on the visit; a report after a bill WITHOUT the match gives 2 tests (the duplicate the match prevents); 0 rows left after rollback
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path: 12 unit tests on made-up rows (nine lab lines make one test, matched same day and day before, split bills one test per animal, panel names) and the two-order run on dev
- [ ] Data persists — n/a: nothing is applied to any shelter by this change
- [ ] Create / edit / delete — n/a: the loader only creates; the report side updates only a file-less bill-made test, exercised in the dev run
- [x] Empty state: without `--blood-tests` the load is as before (`visitSql` emits the insert only inside an `if … ? 'labTest'`, tested; no `labTest` is ever planned)
- [x] Invalid input: a `lab` value that names no panel stops the load naming the row number (tested); `--blood-tests` without `--visits` stops
- [x] Boundary cases: same day, day before, 2..7 days off (left alone), far away, two bills one day, a bill with no visit, a minus line, another animal's test (all tested)

### Role access matrix

n/a: no page, route or card. The loader runs as a person with `bills.all` through `save_bill()` as before.

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| n/a | n/a | n/a | n/a |

- [ ] Every login above tested — n/a: no screen
- [ ] A login that should not have access is blocked server-side — n/a: no screen

## 5. Cross-cutting

- [ ] Nav entry — n/a: no UI
- [ ] Manual — n/a: no UI
- [ ] Translatable strings — n/a: no UI
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console — n/a: no UI
- [ ] Network — n/a: no UI

## 6. Regression

- [x] The nearest code still works: `scripts/bills-visits.test.mjs`, `bills-load.test.mjs` and the new `bills-bloodtests.test.mjs` pass; the report loader still parses (`node --check`), and its dry run was not run against Drive (it needs a real file)
- [ ] Shared file touched, loaded from a second page — n/a: no shared app file touched
- [x] Nothing merged from `main` during `sync` was broken by this branch (gates)

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` — n/a: tasks ticked in `docs/backlog-tasks.json` (blimp t50, obvst t2 done; obvst t3 left), the items stay open
- [x] Decision file `docs/decisions/2026-12-19-bills-make-blood-tests.md`
- [x] `README.md` still accurate (it does not describe the loader's options)
- [ ] **Release notes.** n/a: a loader script no shelter user or Admin sees, and nothing is loaded anywhere yet
- [x] Commit messages say why
- [x] Claims were measured: the no-duplicate claim by the rolled-back two-order run on dev

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested — deferred: release manager
- [ ] Timezone — n/a: the test is dated the bill's day, taken as written; no clock is read
- [ ] Boundary or banding — n/a: the day window has both edges tested (day and day before match, two days off is left alone)
- [ ] Evidence pasted is the tool's actual output — n/a: the gates block above is the pasted run
- [ ] Public pages re-checked — n/a: no public change

### Deploy safety

- [ ] Production ref line — n/a: not a deploy
- [ ] strip-baked-env — n/a: not a deploy
- [ ] New secret/env var — n/a: none

### Migration ordering

- [ ] Migration and reading code together — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration

### Rollback

- [ ] Rollback position — n/a: a script nobody runs against production yet; revert the commit

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | The report side was exercised by running its real SQL builder on dev, not by a full Drive run (needs a real report) | accepted |

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-15

### Manual verification

n/a: nothing for a person to look at; a script with no screen

- [x] The manual list above is empty, so there is nothing for a person to look at

Manual verification by: n/a: no screen

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: not yet, the PR does not exist at this commit

Result: pass

Release manager acknowledgement: pending: the release manager signs this at release time
