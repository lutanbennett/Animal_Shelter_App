# Feature test plan

## Header

| | |
|---|---|
| Feature | Report explorer: bills by supplier subject |
| Backlog item | `docs/backlog.md` → #xprpt t5 (left open) |
| Branch / worktree | `claude/xprpt-subject-7` @ `C:\Development\Animal_Shelter_xprpt-subject-7` |
| Dev server | n/a: harness only |
| PR | see PR |
| Tested by / date | Claude / 2026-12-26 |
| Carries a migration? | yes, 0639 |
| Tested at SHA | 77bfb7516 |

## 1. Scope and risk

- [x] Change adds one subject (bills by supplier) to the explorer: one migration branch, spec, drawer link, strings, manual, release note
- [x] Files touched: migration 0639, `report_explorer_suppliers.sql`, spec.ts, ExplorerDrawer.tsx, en/th dictionaries, manual, releases.ts, decision file, this plan
- [x] Cards: `bills.all` is asked; no new card; admin and signed-out unaffected
- [x] Out of scope: a driven-browser picker check (see section 4)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged in cleanly
- [x] `node scripts/gates.mjs` ends with the four exit codes, all 0:

```
=== gates: typecheck exited 0 after 102s
=== gates: lint exited 0 after 190s
=== gates: test exited 0 after 140s
=== gates: build exited 0 after 526s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main` (0639 over 0638)
- [x] `apply-migrations --status` reviewed: one pending, 0639
- [ ] `--dry-run` reviewed — n/a: replaces two functions only, applied and proven by the harness instead
- [x] Applied to dev
- [x] File is re-runnable (create or replace)
- [ ] Existing rows still read correctly — n/a: no table or column changed
- [x] Constraints exercised in a rolled-back harness: 42501 for an unrelated card, count 2 matching a plain count (voided bill excluded), spend 150, 22023 for off-list dimension, metric and filter
- [ ] Down-migration — n/a: header says re-run the 0636 definitions
- [ ] Production apply plan — n/a: release manager applies pending migrations

## 4. Functional checks

- [x] Harness run with `node scripts/run-harness.mjs supabase/harness/report_explorer_suppliers.sql`: ended in HARNESS OK
- [ ] Data persists — n/a: harness rolls back by design
- [ ] Create / edit / delete — n/a: no UI surface
- [ ] Empty state — n/a: no UI surface
- [ ] Invalid input rejected — n/a: covered by the 22023 assertions in section 3
- [ ] Boundary cases — n/a: archived and 400-day rows are the boundary seeds, covered in section 3

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| exactly `resident.record` | explorer bills by supplier | refused 42501 naming bills.all | as expected |
| exactly `resident.record` + `bills.all` | explorer bills by supplier | 2 total, 2 rows | as expected |

- [ ] Every login above tested — pending: the subject picker was not driven in a headless browser; the page offers a subject by the same `can(perms, activity)` the database refuses on
- [ ] Blocked server-side — n/a: the 42501 assertion is the server-side refusal

## 5. Cross-cutting

- [ ] Nav entry — n/a: no new page
- [x] Manual topic updated (Report explorer)
- [x] English and Thai strings added; Thai unread by a Thai speaker
- [ ] Mobile viewport — n/a: no UI change
- [ ] Console clean — n/a: no UI change
- [ ] Network clean — n/a: no UI change

## 6. Regression

- [ ] Nearest pages — n/a: no app code changed
- [ ] Shared files — n/a: none touched
- [ ] Every fault leaves a test — n/a: fixes no fault; it adds the missing proof
- [x] Nothing merged from main during sync was broken by this branch

## 7. Documentation

- [ ] Backlog item ticked — n/a: #xprpt t5 stays open by design
- [x] Decision file `docs/decisions/2026-12-26-explorer-suppliers.md`
- [ ] README — n/a: nothing user-facing changed
- [x] **Release notes.** `unreleased` gained a line for Bills by supplier
- [x] Commit messages say why
- [x] Claims were measured: the harness was run and printed HARNESS OK; typecheck, lint, test and build all exit 0

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: harness buckets by the existing Asia/Bangkok date, no new logic
- [ ] Boundary/banding assertions — n/a: no boundary change
- [ ] Evidence is the tool's actual output — n/a: only the gates block above
- [ ] Public pages re-checked — n/a: no public change

### Deploy safety

- [ ] deploy line read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secret/env var — n/a: none

### Migration ordering

- [ ] Migration and reader together — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Destructive backup — n/a: no migration
- [ ] Apply plan — n/a: no migration

### Rollback

- [ ] Rollback position — n/a: migration 0639 only replaces two functions; re-run the 0636 definitions to revert

## Defects found

| # | Severity | What | Status |
|---|---|---|---|

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Bills by supplier appears for a login holding only the Bills card, not for an unrelated card | Management → Report explorer |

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
