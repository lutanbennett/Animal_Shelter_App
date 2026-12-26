# Feature test plan

## Header

| | |
|---|---|
| Feature | Report explorer: utility readings subject |
| Backlog item | `docs/backlog.md` → #xprpt t5 (left open) |
| Branch / worktree | `claude/xprpt-subject-9` @ `C:\Development\Animal_Shelter_xprpt-subject-9` |
| Dev server | http://localhost:3005 (stopped after the check) |
| PR | see PR |
| Tested by / date | Claude / 2026-12-26 |
| Carries a migration? | yes, 0642 |
| Tested at SHA | fcffae8ed |

## 1. Scope and risk

- [x] Change adds one subject (utility readings, from `meter_readings`): one migration branch, spec, drawer link, strings, manual, release note
- [x] Files touched: migration 0642, `report_explorer_utilities.sql`, spec.ts, ExplorerDrawer.tsx, routes.ts (explorer anyOf gains bills.all), en/th dictionaries, manual, releases.ts, decision file, this plan, backlog-tasks note
- [x] Cards: `bills.all` (read) is asked; no new card; Admin untouched
- [x] Out of scope: other subjects; Lao wording (explorer names are not in the Lao dictionaries)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — branch was cut from current origin/main (7572dd4a6), nothing to merge
- [x] `node scripts/gates.mjs` ends with the four exit codes, all 0:

```
=== gates: typecheck exited 0 after 137s
=== gates: lint exited 0 after 302s
=== gates: test exited 0 after 153s
=== gates: build exited 0 after 351s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main` (0642 over 0639)
- [x] `apply-migrations --status` reviewed: one pending, 0642
- [x] `--dry-run` reviewed: ok
- [x] Applied to dev
- [x] File is re-runnable (create or replace)
- [ ] Existing rows still read correctly — n/a: no table or column changed
- [x] Constraints exercised in a rolled-back harness: 42501 naming `bills.all` with no card and with an unrelated card, units total 22 over 3 readings matching a plain count, utility filter 22, drill rows 3, 22023 for off-list dimension, metric and filter
- [ ] Down-migration — n/a: header says re-run the 0640 definitions
- [ ] Production apply plan — n/a: release manager applies pending migrations

## 4. Functional checks

- [x] Harness run with `node scripts/run-harness.mjs supabase/harness/report_explorer_utilities.sql`: ended in HARNESS OK
- [ ] Data persists — n/a: harness rolls back by design
- [ ] Create / edit / delete — n/a: no new write path
- [ ] Empty state — n/a: shared explorer code, unchanged
- [ ] Invalid input rejected — n/a: covered by the 22023 assertions in section 3
- [ ] Boundary cases — n/a: archived row is the boundary seed, covered in section 3

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| exactly `bills` (driven headless, dev) | explorer subject Utility readings | offered; 128 readings grouped by property; drawer for one property opened, rows link to /bills/utilities | as expected |
| exactly an unrelated card (harness only, not driven) | explorer subject Utility readings | refused 42501 naming bills.all | proven by the harness, not driven |

- [x] The driven login above tested, headless Chrome through `signedInPage`, page text read back
- [ ] Blocked server-side — n/a: the 42501 assertion in the harness is the server-side refusal

## 5. Cross-cutting

- [ ] Nav entry — n/a: no new page
- [x] Manual topic updated (Report explorer)
- [x] English and Thai strings added; Thai unread by a Thai speaker; Lao not added
- [ ] Mobile viewport — n/a: no layout change
- [ ] Console clean — n/a: no layout change
- [ ] Network clean — n/a: no layout change

## 6. Regression

- [ ] Nearest pages — n/a: only the explorer's lists changed
- [ ] Shared files — n/a: dictionaries and releases.ts gained one entry each
- [ ] Every fault leaves a test — n/a: fixes no fault; the harness is the proof
- [x] Nothing merged from main during sync was broken by this branch

## 7. Documentation

- [ ] Backlog item ticked — n/a: #xprpt t5 stays open by design (note added to its detail)
- [x] Decision file `docs/decisions/2026-12-26-explorer-meter-readings.md`
- [ ] README — n/a: nothing user-facing changed there
- [x] **Release notes.** `unreleased` gained a line for Utility readings
- [x] Commit messages say why
- [x] Claims were measured: harness printed HARNESS OK; all four gates exit 0; explorer driven headless

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: period_end is a plain date, no conversion
- [ ] Boundary/banding assertions — n/a: no boundary change
- [ ] Evidence is the tool's actual output — n/a: only the gates block above
- [ ] Public pages re-checked — n/a: no public change

### Deploy safety

- [ ] deploy line read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secret/env var — n/a: none

### Migration ordering

- [ ] Migration and reader together — n/a: the picker only offers the subject after the functions know it; an old build never asks for it
- [ ] Production dry-run — deferred: release manager
- [ ] Destructive backup — n/a: replaces two functions only
- [ ] Apply plan — deferred: release manager

### Rollback

- [ ] Rollback position — n/a: re-run the 0640 definitions to revert

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | medium | A login holding only the Bills card could not open the explorer page (route list lacked bills.all); also hid Bills by supplier | fixed: bills.all added to the route anyOf |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Utility readings looks right in the picker, in English and Thai | Management → Report explorer |

## Sign-off

### Automated and scripted checks

- [x] Everything verifiable without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-26

### Manual verification

- [ ] The manual list above is empty — pending: a person to look at the new subject in the picker

Manual verification by: pending: Lutan

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the plan is committed on the branch
- [ ] Handed to the production release manager — n/a: nothing to deploy

Result: pass

Release manager acknowledgement: pending: release manager pre-deploy pass
