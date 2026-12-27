# Feature test plan

## Header

| | |
|---|---|
| Feature | Report explorer opens for a vaccinations-only or prescriptions-only card |
| Backlog item | `docs/backlog.md` → #xprpt t6 (ticked) |
| Branch / worktree | `claude/explorer-cards` @ `C:\Development\Animal_Shelter_explorer-cards` |
| Dev server | http://localhost:3014 |
| PR | see PR |
| Tested by / date | Claude / 2026-12-27 |
| Carries a migration? | no |
| Tested at SHA | b5fb3fdc7 |

## 1. Scope and risk

- [x] Change adds two activities to the explorer route's anyOf, a unit test, a release note and a task tick
- [x] Files touched: routes.ts, new spec-opens-page.test.mjs, releases.ts, backlog-tasks.json, this plan
- [x] Cards: medical.immunizations and medical.prescriptions now open the page; bills.all was already there (landed with 8f263d9c1); the page and database still ask each subject's own card
- [x] Out of scope: new subjects; spec.ts untouched

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — done before the push
- [x] `node scripts/gates.mjs` ends with the four exit codes, all 0:

```
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows — n/a: no data change
- [ ] Constraints exercised — n/a: no schema change
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [ ] Harness — n/a: no database change
- [ ] Data persists — n/a: nothing is written
- [ ] Create / edit / delete — n/a: no write path
- [ ] Empty state — n/a: unchanged
- [ ] Invalid input rejected — n/a: unchanged
- [ ] Boundary cases — n/a: unchanged

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| exactly `bills` (driven headless, dev) | /management/explorer | opens; subjects Bills by supplier and Utility readings only | as expected |
| exactly `view_medical` (driven headless, dev) | /management/explorer | opens; medical subjects incl. Prescriptions and Vaccinations | as expected |
| exactly `medical_records` (driven headless, dev) | /management/explorer | opens | as expected |

- [x] The driven logins above tested, headless Chrome through `signedInPage`, page text read back
- [ ] Blocked server-side — n/a: unchanged; the database function still refuses a subject whose card is not held

## 5. Cross-cutting

- [ ] Nav entry — n/a: no new page
- [ ] Manual topic — n/a: no wording change
- [ ] Strings — n/a: no new strings
- [ ] Mobile viewport — n/a: no layout change
- [ ] Console clean — n/a: no layout change
- [ ] Network clean — n/a: no layout change

## 6. Regression

- [ ] Nearest pages — n/a: only one route's anyOf changed
- [ ] Shared files — n/a: routes.ts gained two list entries
- [x] Every fault leaves a test — spec-opens-page.test.mjs, one case per subject
- [x] Nothing merged from main during sync was broken by this branch

## 7. Documentation

- [x] Backlog task t6 ticked in docs/backlog-tasks.json
- [ ] Decision file — n/a: no design choice beyond the brief
- [ ] README — n/a: nothing user-facing there
- [x] **Release notes.** `unreleased` gained a line
- [x] Commit messages say why
- [x] Claims were measured: unit test and driven logins run

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: none
- [ ] Boundary/banding assertions — n/a: none
- [ ] Evidence is the tool's actual output — n/a: only the gates block above
- [ ] Public pages re-checked — n/a: no public change

### Deploy safety

- [ ] deploy line read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secret/env var — n/a: none

### Migration ordering

- [ ] Migration and reader together — n/a: no migration
- [ ] Production dry-run — deferred: release manager
- [ ] Destructive backup — n/a: no migration
- [ ] Apply plan — deferred: release manager

### Rollback

- [ ] Rollback position — n/a: revert the commit

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | medium | A vaccinations-only or prescriptions-only login landed on No access | fixed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Nothing beyond the driven logins | n/a |

## Sign-off

### Automated and scripted checks

- [x] Everything verifiable without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-27

### Manual verification

- [ ] The manual list above is empty — n/a: driven logins read back the page

Manual verification by: n/a: driven headless, nothing for a person to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the plan is committed on the branch
- [ ] Handed to the production release manager — n/a: nothing to deploy

Result: pass

Release manager acknowledgement: pending: release manager pre-deploy pass
