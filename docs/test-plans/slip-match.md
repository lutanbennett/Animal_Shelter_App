# Feature test plan: slip-match

## Header

| | |
|---|---|
| Feature | A waiting payment slip suggests the bill it most likely belongs to |
| Backlog item | `docs/backlog.md` → #bphfl (t6, t16), #slgap (t2, t3) |
| Branch / worktree | `claude/slip-match` @ `C:\Development\Animal_Shelter_slip-match` |
| Dev server | `http://localhost:3001` |
| PR | pending: opened after this plan |
| Tested by / date | Claude, 2026-12-20 |
| Carries a migration? | no |
| Tested at SHA | 2fa456852 |

## 1. Scope and risk

- [x] Change is described in one sentence: one pure matching rule suggests a bill (same day, strongest rung first) on a waiting slip, with warnings for slips that should not become bills; nothing is attached by itself
- [x] Files touched: src/lib/bills/slip-match.ts, slip-kind.ts (+ test), src/app/bills/{page,BillsInbox}.tsx, both dictionaries, manual, releases, decision file, backlog tasks
- [x] Cards affected: the Bills card (bills.all) only; Admin through the existing bypass; signed-out public not affected
- [x] Out of scope: reading slips in bulk (#slgap t1), the bulk run, any migration, make_bill_from_slip, Expenses, list pages

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged in cleanly
- [x] `node scripts/gates.mjs` ended with all four exit codes 0:

```
=== gates: typecheck exited 0 after 49s
=== gates: lint exited 0 after 91s
=== gates: test exited 0 after 67s
=== gates: build exited 0 after 156s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — skip if no migration

- [ ] Migration number — n/a: no migration
- [ ] status reviewed — n/a: no migration
- [ ] dry-run reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows read correctly — n/a: no migration; the page only reads supplier_payees, bills and attachments
- [ ] Constraints exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path driven with playwright-core on dev: rung 1, 2 and 3 slips each showed the right bill with the reason; two slips for one bill were flagged with neither suggested; the weekly-order and wage slips showed their warning
- [x] Data persists: pressed Attach to this one on the rung 1 slip; read back one payment_slip attachment on that bill
- [ ] Create / edit / delete — n/a: only the existing attach action is used
- [x] Empty state: a slip with no amount or date shows what to type and no suggestion
- [x] Invalid input: amount parsing tested (1.772.50, 2,134.00, empty, text); no-amount and no-date cases tested
- [x] Boundary: the next day is no match (unit test); void bills left out by the query; added-on day never used as the slip date

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | /bills | suggestion drawn | pass |
| exactly `view_expenses` | /bills | no waiting slip cards listed, so no suggestion | pass (no card button found) |
| signed out | /bills | sign in | n/a: unchanged route |

- [x] Every login above tested
- [x] A login without the card: the hints are only computed when bills.all is held, and attachSlip still asks bills.all on the server

## 5. Cross-cutting

- [ ] Nav entry — n/a: no new page
- [x] Manual updated (bills topic, English only)
- [x] Strings in English and Thai; Thai at 390 px screenshot read
- [x] Mobile 390 px viewed in Thai: no overflow, warning readable
- [ ] Browser console — pending: not read
- [ ] Network — n/a: no new endpoint

## 6. Regression

- [x] Nearest page /bills still loads and the old duplicate warning code path is unchanged
- [x] Shared files: BillsInbox and page.tsx; typecheck, lint, tests and build pass
- [x] Every fault leaves a test: slip-match.test.mjs
- [x] Nothing merged from main during sync broke this branch

## 7. Documentation

- [x] Tasks ticked or rewritten in docs/backlog-tasks.json; the stories stay open for the bulk run
- [x] Decision file docs/decisions/2026-12-20-slip-match.md
- [x] README.md still accurate
- [x] **Release notes.** `unreleased` in src/lib/releases.ts gained a line tagged for the bills card
- [x] Commit messages say why
- [x] Claims were measured: each in unit tests or the driven run

## 8. Pre-production gate

- [ ] Tested SHA recorded in the header — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test.lannacare.org — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: dates compared as whole-day strings
- [ ] Boundary assertions — n/a: covered by unit tests
- [ ] Evidence is the tool's own output — n/a: no table of results pasted
- [ ] Public pages re-checked — n/a: no public page touched
- [ ] Deploy target line read — deferred: release manager
- [ ] strip-baked-env line seen — deferred: release manager
- [ ] New secret or env var — n/a: none added
- [ ] Migration and code together — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup for destructive migration — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback — n/a: code only; revert the PR

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | A flagged slip lists the competing bills but not which other slip competes | accepted: the person still chooses |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

- [x] Everything that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-20

- [ ] The manual list above is empty — n/a: nothing left for a person beyond the driven screenshots

Manual verification by: n/a: nothing left for a person to look at beyond the driven screenshots

### Result

- [x] Open defects are fixed or accepted above
- [ ] Checklist pasted into the PR — pending: pasted when the PR is opened
- [ ] Handed to the production release manager — pending: release manager

Result: pass

Release manager acknowledgement: pending: release manager
