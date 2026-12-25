# Feature test plan

## Header

| | |
|---|---|
| Feature | Report explorer: vaccinations subject |
| Backlog item | `docs/backlog.md` → #xprpt t5 (left open) |
| Branch / worktree | `claude/xprpt-subject-8` @ `C:\Development\Animal_Shelter_xprpt-subject-8` |
| Dev server | http://localhost:3013 (stopped after the check) |
| PR | see PR |
| Tested by / date | Claude / 2026-12-26 |
| Carries a migration? | yes, 0640 |
| Tested at SHA | fcffae8ed |

## 1. Scope and risk

- [x] Change adds one subject (vaccinations, from `immunization_records`): one migration branch, spec, drawer link, strings, manual, release note
- [x] Files touched: migration 0640, `report_explorer_vaccinations.sql`, spec.ts, ExplorerDrawer.tsx, en/th dictionaries, manual, releases.ts, decision file, this plan, backlog-tasks note
- [x] Cards: `medical.immunizations` (read) is asked; no new card; Admin untouched
- [x] Out of scope: other subjects; medications (already the prescriptions subject)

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

- [x] Migration number is one above the highest on `main` (0640 over 0639)
- [x] `apply-migrations --status` reviewed: one pending, 0640
- [x] `--dry-run` reviewed: ok
- [x] Applied to dev (re-applied after fixing the vaccine-name read, using --forget on my own file)
- [x] File is re-runnable (create or replace)
- [ ] Existing rows still read correctly — n/a: no table or column changed
- [x] Constraints exercised in a rolled-back harness: 42501 naming `medical.immunizations` with no card and with an unrelated card, count 2 matching a plain count (archived row excluded), mandatory filter 2, 22023 for off-list dimension, metric and filter
- [ ] Down-migration — n/a: header says re-run the 0639 definitions
- [ ] Production apply plan — n/a: release manager applies pending migrations

## 4. Functional checks

- [x] Harness run with `node scripts/run-harness.mjs supabase/harness/report_explorer_vaccinations.sql`: ended in HARNESS OK
- [ ] Data persists — n/a: harness rolls back by design
- [ ] Create / edit / delete — n/a: no new write path
- [ ] Empty state — n/a: shared explorer code, unchanged
- [ ] Invalid input rejected — n/a: covered by the 22023 assertions in section 3
- [ ] Boundary cases — n/a: archived row is the boundary seed, covered in section 3

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| exactly `view_medical` (driven headless, dev) | explorer subject Vaccinations | offered and opens | as expected |
| exactly `view_residents` (driven headless, dev) | explorer subject Vaccinations | not offered | as expected |

- [x] Every login above tested, headless Chrome through `signedInPage`, page text read back
- [ ] Blocked server-side — n/a: the 42501 assertion in the harness is the server-side refusal

## 5. Cross-cutting

- [ ] Nav entry — n/a: no new page
- [x] Manual topic updated (Report explorer)
- [x] English and Thai strings added; Thai unread by a Thai speaker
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
- [x] Decision file `docs/decisions/2026-12-26-explorer-vaccinations.md`
- [ ] README — n/a: nothing user-facing changed there
- [x] **Release notes.** `unreleased` gained a line for Vaccinations
- [x] Commit messages say why
- [x] Claims were measured: harness printed HARNESS OK; all four gates exit 0; picker driven headless

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: date_administered is a plain date, no conversion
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

- [ ] Rollback position — n/a: re-run the 0639 definitions to revert

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | First harness run put every vaccine under "Optional": the base types table is not readable by this card alone | fixed: names read through `picker_immunization_types` |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Vaccinations looks right in the picker, in English and Thai | Management → Report explorer |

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
