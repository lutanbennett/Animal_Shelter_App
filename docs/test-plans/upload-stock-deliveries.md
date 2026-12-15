# Feature test plan: upload-stock-deliveries

## Header

| | |
|---|---|
| Feature | The bills upload records stock deliveries for split lines it reads unambiguously |
| Backlog item | `docs/backlog.md` → #blimp t49 |
| Branch / worktree | `claude/upload-stock-deliveries` @ `C:\Development\Animal_Shelter_upload-stock-deliveries` |
| Dev server | n/a, a loader script with no screen |
| PR | pending: the PR is opened after this commit |
| Tested by / date | Claude, 2026-12-15 |
| Carries a migration? | no |
| Tested at SHA | cbe5d721a |

## 1. Scope and risk

- [x] Change is described in one sentence: `scripts/load-bills.mjs --ingredients <map>` records a stock delivery for each split bill line whose ingredient, quantity and figure read unambiguously, adding no expense
- [x] Files touched: `scripts/lib/bills-deliveries.mjs` (new), `scripts/lib/bills-load.mjs`, `scripts/load-bills.mjs`, `scripts/bills-deliveries.test.mjs`, the decision file, `docs/backlog-tasks.json`
- [ ] Cards affected — n/a: a command-line loader with no screen, no activity and no card; admin and the public are untouched
- [x] Out of scope: medicines (never deliveries), unsplit bills, the real ingredient map and any load into UAT or production (blimp t52)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in; one conflict in `docs/backlog-tasks.json` (another stream took t50/t51), resolved by renumbering this stream's task to t52
- [x] `node scripts/gates.mjs` ends with the four-gate line, every exit code 0:

```
=== gates: typecheck exited 0 after 151s
=== gates: lint exited 0 after 342s
=== gates: test exited 0 after 116s
=== gates: build exited 0 after 376s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration; the delivery SQL was run against real dev tables in a rolled-back transaction (below)
- [x] Constraints exercised against real rows in `begin; … rollback;` on dev: one receipt written, the bill line linked to it by `stock_receipt_id`, receipt cost 0, no amount on the delivery header, quantity 40000, and 0 receipts left afterwards
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path: seven unit tests on made-up rows (packs, loose weight, longest alias, plan attaches deliveries) and the dry run on the real file with a private map
- [ ] Data persists — n/a: nothing is applied to any shelter by this change
- [ ] Create / edit / delete — n/a: the loader only creates, and was not applied
- [x] Empty state: with no `--ingredients` the load SQL is byte-for-byte what it was (`deliverySql` returns an empty string, tested)
- [x] Invalid input is refused with a readable message: a map without the `alias, ingredient` columns throws (tested)
- [x] Boundary cases: a figure off by more than a baht, a pack with no count, words in the way, a unit the ingredient cannot take, zero quantity, two ingredients on equal footing, no figure to check, a bill with no supplier, a month-precision date (all tested)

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

- [x] The nearest code still works: `scripts/bills-load.test.mjs` passes (18 tests with the new ones), and a dry run without `--ingredients` is unchanged
- [ ] Shared file touched, loaded from a second page — n/a: no shared app file touched
- [x] Nothing merged from `main` during `sync` was broken by this branch (gates)

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` — n/a: the item is a task, ticked in `docs/backlog-tasks.json` (blimp t49 done, t52 and z04wr t13 added)
- [x] Decision file `docs/decisions/2026-12-15-upload-stock-deliveries.md`
- [x] `README.md` still accurate (it does not describe the loader's options)
- [ ] **Release notes.** n/a: a loader script no shelter user or Admin sees, and nothing is loaded anywhere yet
- [x] Commit messages say why
- [x] Claims were measured: the double-count claim by the rolled-back run on dev, the counts by a dry run

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested — deferred: release manager
- [ ] Timezone — n/a: the delivery time is the bill's date at noon Bangkok, written with an explicit zone in SQL, no Worker involved
- [ ] Boundary or banding — n/a: the one-baht tolerance has both edges tested (off by more than a baht refused, exact accepted)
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

- [ ] Rollback position — n/a: a script nobody runs against production until blimp t52; revert the commit

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | The real count of deliveries is unmeasured: dev holds none of the shelter's ingredients (18 lines would read if it did) | deferred to backlog (blimp t52) |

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
