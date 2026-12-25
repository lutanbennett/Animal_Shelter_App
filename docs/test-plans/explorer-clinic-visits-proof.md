# Feature test plan

## Header

| | |
|---|---|
| Feature | Seeded card-access proof for the explorer clinic visits subject |
| Backlog item | `docs/backlog.md` → #xprpt t5 (left open) |
| Branch / worktree | `claude/xprpt-subject-6` @ `C:\Development\Animal_Shelter_xprpt-subject-6` |
| Dev server | n/a: harness only |
| PR | see PR |
| Tested by / date | Claude / 2026-12-25 |
| Carries a migration? | no |
| Tested at SHA | 2b02a4131 |

## 1. Scope and risk

- [x] Change is one new rolled-back harness proving the existing clinic visits subject by card
- [x] Files touched: `supabase/harness/report_explorer_clinic_visits.sql`, a decision file, this plan; no app code, no migration
- [x] Cards: `medical.visits` is asked (unchanged); admin and signed-out unaffected
- [x] Out of scope: new dimensions, a driven-browser picker check

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged in cleanly
- [x] `node scripts/gates.mjs` ends with the four exit codes, all 0:

```
=== gates: typecheck exited 0 after 109s
=== gates: lint exited 0 after 313s
=== gates: test exited 0 after 151s
=== gates: build exited 0 after 588s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `apply-migrations --status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [x] Constraints exercised in a rolled-back harness: 42501 for an unrelated card, count 3 with the card matching a plain count (archived and old rows excluded), 22023 for off-list dimension, metric and filter
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Harness run with `node scripts/run-harness.mjs supabase/harness/report_explorer_clinic_visits.sql`: ended in HARNESS OK
- [ ] Data persists — n/a: harness rolls back by design
- [ ] Create / edit / delete — n/a: no UI surface
- [ ] Empty state — n/a: no UI surface
- [ ] Invalid input rejected — n/a: covered by the 22023 assertions in section 3
- [ ] Boundary cases — n/a: archived and 400-day rows are the boundary seeds, covered in section 3

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| exactly `resident.record` | explorer clinic visits | refused 42501 naming medical.visits | as expected |
| exactly `resident.record` + `medical.visits` | explorer clinic visits | 3 total, 3 rows | as expected |

- [ ] Every login above tested — n/a: only the two database-level logins above; admin and signed-out not driven
- [ ] Blocked server-side — n/a: the 42501 assertion is the server-side refusal

## 5. Cross-cutting

- [ ] Nav entry — n/a: no UI change
- [ ] Manual — n/a: no UI change
- [ ] Translatable strings — n/a: none added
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
- [x] Decision file `docs/decisions/2026-12-25-explorer-clinic-visits-proof.md`
- [ ] README — n/a: nothing user-facing changed
- [ ] **Release notes.** n/a: a test harness only, nobody would notice
- [x] Commit messages say why
- [x] Claims were measured: the harness was run and printed HARNESS OK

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

- [ ] Rollback position — n/a: a harness file, nothing deployed

## Defects found

| # | Severity | What | Status |
|---|---|---|---|

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

### Automated and scripted checks

- [x] Everything verifiable without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-25

### Manual verification

- [ ] The manual list above is empty — n/a: nothing for a person to look at

Manual verification by: n/a: no UI surface

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the plan is committed on the branch
- [ ] Handed to the production release manager — n/a: nothing to deploy

Result: pass

Release manager acknowledgement: pending: release manager pre-deploy pass
