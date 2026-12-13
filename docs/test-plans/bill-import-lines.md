# Feature test plan: bill-import-lines

## Header

| | |
|---|---|
| Feature | The importer and load scripts write one bill with one line each, and read meter readings |
| Backlog item | `docs/backlog.md` → `#bdsln` step 8 (t5), `#blimp` t16 |
| Branch / worktree | `claude/bill-import-lines` @ `C:\Development\Animal_Shelter_bill-import-lines` |
| Dev server | port 3005 |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-13 |
| Carries a migration? | no |
| Tested at SHA | 6e64717dc |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed: `src/lib/bills/` (import, import-load, import-access, import-bill, meter-text), `/bills/import`, `/bills` (the link), `scripts/load-bills.mjs`, `scripts/lib/bills-load.mjs`, `reset-uat-bills.mjs`, `bills-import-dryrun.mjs`
- [x] Cards affected identified: Bills and Correct bills (the import now opens on `bills.all`); admin unchanged; public unaffected
- [x] Out of scope written down: vet visits from bills, the description splitter, production, reloading UAT (decision file)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every exit code `0`

```
=== gates: typecheck exited 0 after 61s
=== gates: lint exited 0 after 109s
=== gates: test exited 0 after 61s
=== gates: build exited 0 after 128s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number — n/a: no migration
- [ ] Status reviewed — n/a: no migration
- [ ] Dry run reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows read correctly — n/a: no migration
- [x] **Constraints exercised against real rows** in a rolled-back harness on dev: the loader's SQL wrote a vet remainder (type and VAT kept), a utility line with its reading (1 to 11, 10 units) and an unallocated utility line; the total rule passed with constraints forced immediate
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: the Import screen on dev added 2 bills from a 3-row file
- [x] Data persists — both read back on All bills after navigating
- [ ] Create / edit / delete — n/a: the import only creates; correct and void are unchanged screens
- [ ] Empty state — n/a: no list changed
- [x] Invalid input is rejected with a readable message: the utility row with no place was refused with why
- [x] Boundary cases: several months in one description, reconnection fees, unchanged meter, missing place, two bills of one day (unit tests)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | `/bills/import` | yes | unchanged short-circuit, not driven |
| exactly `bills` | `/bills/import` | yes, and can add | driven: added 2 |
| signed out | `/bills/import` | no | existing guard, not driven |

- [ ] Every login above tested — n/a: admin and signed-out go through guards this change did not alter
- [ ] A login without access is blocked server-side — n/a: the page guard and `save_bill()` ask `bills.all`; the menu-coverage and route tests pass, not driven separately

## 5. Cross-cutting

- [x] Nav entry: the Bills page link to the import is back, drawn only when the page would open
- [x] Manual updated (`src/lib/manual/en.ts`) — the text was edited; the page was not loaded
- [x] Translatable strings are in `en.ts` and `th.ts` (the Thai is not read by a Thai speaker)
- [ ] Mobile viewport — pending: the new line on the result panel has not been looked at on a phone
- [ ] Browser console clean — n/a: driven headless, console not collected
- [ ] Network clean — n/a: driven headless, requests not collected

## 6. Regression

- [x] Nearest pages: All bills loaded after the import
- [ ] Shared files checked from a second page — n/a: `routes.ts` change is one entry, covered by the route tests
- [x] Nothing merged from `main` during `sync` was broken by this branch (main brought the access-request wording and bill-kind behaviour (#kmove); gates were re-run after both)

## 7. Documentation

- [x] Backlog tasks ticked on this branch (`bdsln` t5, `blimp` t16); two added
- [x] Decision file `docs/decisions/2026-12-13-bill-import-lines.md`
- [x] `README.md` still accurate
- [x] **Release notes.** One line in `unreleased`, tagged to the Bills cards
- [x] Commit messages say why
- [x] **Claims in commit messages and decisions were measured**

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA is the tip of main at deploy time — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke test — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: no "today" is derived; dates come from the file
- [ ] Boundary change — n/a: no threshold changed
- [ ] Evidence unedited — n/a: no deployed evidence yet
- [ ] Public pages — n/a: no public page changed

### Deploy safety

- [ ] Production ref read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secrets — n/a: none

### Migration ordering

- [ ] Migration and code together — n/a: no migration
- [ ] Production dry run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration

### Rollback

- [x] Rollback: redeploy the previous build; bills already imported stay in the new tables and can be voided on All bills

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | An imported clinic bill without an animal cannot keep its type from the Import screen, only from the loader | accepted: the row is refused with the reason |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The import result panel on a phone, and the Thai wording | `/bills/import` |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-13

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the phone view and the Thai wording

Manual verification by: pending: the phone view and the Thai wording

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: pasted with the PR
- [ ] Handed to the production release manager — pending: the next release

Result: pass with accepted defects

Release manager acknowledgement: pending: the next release
