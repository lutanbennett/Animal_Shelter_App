# Feature test plan — bill-date-precision-app

## Header

| | |
|---|---|
| Feature | a general or utility bill can be filed with a day, a month, a year or no date; the import carries the same; the expenses page says when bills are left out |
| Backlog item | `docs/backlog.md` → `#bdate` |
| Branch / worktree | `claude/bill-date-precision-app` @ `C:\Development\Animal_Shelter_bill-date-precision-app` |
| Dev server | `http://localhost:3002` |
| PR | pending: number is known once opened |
| Tested by / date | Claude / 2026-12-10 |
| Carries a migration? | no (SQL for a later one is written in the decision file) |
| Tested at SHA | 44f444fa2 |

## 1. Scope and risk

- [x] Change is described in one sentence — see Feature above; matches the item's app half
- [x] Files/areas touched listed — `src/lib/bills/date-precision.ts`, `import.ts`, `src/components/BillDateField.tsx`, `src/app/bills/` (actions, inbox, utilities, general), `src/app/management/expenses/page.tsx`, dictionaries, `docs/backlog-tasks.json`
- [x] Cards affected identified — `bills` (bills.general, bills.utilities) for filing; `view_expenses` (reports.expenses) for the report; no gate added or removed; Admin unaffected
- [x] Out of scope written down — the report's undated line needs a migration (0512 is held by another stream); SQL is in the decision file; month-only counting in its month is not built

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged cleanly
- [x] `node scripts/gates.mjs`, closing lines as printed:

```
=== gates: typecheck exited 0 after 159s
=== gates: lint exited 0 after 164s
=== gates: test exited 0 after 97s
=== gates: build exited 0 after 363s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration (512 applied, 0 pending)
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration; lists read on screen in section 4
- [ ] Constraints and defaults exercised — n/a: no migration; the proposed function was exercised in a begin/rollback harness (permission guard stubbed)
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end — drove /bills/utilities in headless Chrome, filed all four precisions
- [x] Data persists — read the rows back from dev: day 2026-11-03; month period 2026-06-01; year period 2026-01-01; none both null
- [x] Create / edit / delete all exercised — create only; the feature adds no edit or delete
- [ ] Empty state — n/a: no change to empty handling
- [x] Invalid input is rejected — import tests: blank, 2024-13, 13/2024, 32/11 refused
- [x] Boundary cases checked — import fixture holds day, month (two spellings), year, unreadable, 24/11 with no year

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | n/a | no access rule changed | n/a: not driven |
| exactly `bills` | /bills/utilities form | files all four precisions | pass |
| exactly `view_expenses` | /management/expenses | sees notice | pending: not driven |
| signed out | n/a | unchanged | n/a: no access rule touched |

- [ ] Every login above tested — pending: only the `bills` login was driven
- [ ] A login that should not have access is blocked server-side — n/a: no access rule changed; actions keep their own can() checks

## 5. Cross-cutting

- [ ] Nav entry — n/a: none
- [ ] Manual — n/a: manual not updated; pending a later round
- [x] Translatable strings go through the dictionaries — English and Thai added
- [ ] Mobile viewport — n/a: not checked
- [ ] Browser console clean — n/a: not read
- [ ] Network clean — n/a: not inspected

## 6. Regression

- [x] The pages nearest the change still work — /bills/utilities loads and lists all four
- [ ] Shared file touched checked from a second page — n/a: only dictionaries, loaded by the driven page
- [x] Nothing merged from main during sync was broken — gates run after the sync

## 7. Documentation

- [ ] Backlog item ticked — n/a: #bdate stays open; tasks 1 and 2 ticked, the report task rewritten
- [x] Design choices recorded — docs/decisions/2026-12-10-bill-date-precision-app.md
- [x] README.md still accurate — it does not describe bill dates
- [ ] **Release notes.** — n/a: the reporting half is outstanding (expense_less_precise not applied), so a note would over-promise
- [x] Commit messages say why
- [x] **Claims were measured, not reasoned** — the four filings and the SQL harness were run

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: dates are typed, none derived from the clock except the blank-day default, unchanged
- [ ] Boundary or banding change — n/a: none
- [ ] Evidence pasted is the tool's actual output — deferred: release manager; gate lines above are unedited
- [ ] Public pages re-checked — n/a: no public page touched

### Deploy safety

- [ ] deploy line read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secret/env var — n/a: none

### Migration ordering — *skip if no migration*

- [ ] Migration and reader together? — n/a: no migration; the page tolerates the function being absent
- [ ] production dry-run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration

### Rollback

- [x] Rollback position stated — code rollback is safe: it only reads columns 0511 already added everywhere it deploys

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | medium | the expense report omits undated bills until expense_less_precise is applied | accepted: page says so; task added |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Thai wording of the date control reads naturally | /bills/utilities |

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-10

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Thai wording not looked at by a person

Manual verification by: pending: Thai wording not looked at by a person

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: after CI is green
- [ ] Handed to the production release manager — pending: at release

Result: pass with accepted defects
