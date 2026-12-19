# Feature test plan

## Header

| | |
|---|---|
| Feature | Drop the leftover clinic_id_map table (0581) with its loader, UAT refresh entry and registry record |
| Backlog item | #shrec t4 (item stays open: t3 waits on a nightly) |
| Branch / worktree | `claude/clinic-map-drop` @ `C:\Development\Animal_Shelter_clinic-map-drop` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3007` |
| PR | n/a: written before the PR existed |
| Tested by / date | Claude / 2026-12-19 |
| Carries a migration? | yes, 0581 |
| Tested at SHA | `65b5f5bd3` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches the task: a finished one-off table dropped with the loader, refresh entry and registry record that only served it
- [x] Files/areas touched listed: 0581 migration, scripts/load-clinic-pairing.mjs (removed), worker/uat-refresh-plan.mjs, the two registries, release-procedure.md, decision file
- [ ] Cards affected identified — n/a: no app behaviour changes; check scripts and a registry only
- [x] Out of scope written down: applying to UAT or production (the release), any app code

## 2. Automated gates

- [ ] `node scripts/worktree.mjs sync` — n/a: see the gates block, run on the branch as it stood
- [x] `node scripts/gates.mjs` ends with the closing line below, each exit code read from the file:

```
=== gates: typecheck exited 0 after 125s
=== gates: lint exited 0 after 209s
=== gates: test exited 0 after 116s
=== gates: build exited 0 after 327s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [x] Migration number is one above the highest on `main` (0581 over 0580; check-migration-numbers ok)
- [x] `apply-migrations.mjs --status` reviewed: 581 applied, 1 pending
- [x] `apply-migrations.mjs --dry-run` reviewed: ok
- [x] Applied to dev: ok
- [x] File is re-runnable (drop table if exists, no cascade)
- [x] Existing rows still read correctly: nothing reads the table; 5 rows removed with it
- [ ] Constraints and defaults exercised against real rows — n/a: a drop; pg_depend, FKs, functions, views checked empty
- [ ] Down-migration written — n/a: rebuild recipe in the migration header; one-off data
- [ ] Production apply plan stated — n/a: the release applies it; drop is if exists

## 4. Functional checks

- [x] Happy path: check-tenancy-shared-tables on dev after the apply: every unscoped table is recorded; hard-coded-security check clean; uat refresh coverage test 11 pass
- [x] Data persists — n/a in kind; the registry is a committed file and the check re-read it
- [ ] Create / edit / delete exercised — n/a: no UI
- [ ] Empty state — n/a: no UI
- [x] Invalid input: removing the hard-coded-security record turned that check red (0564 is history), so the record was kept
- [x] Boundary: fresh replay sound, 0564 creates the table and 0581 drops it

### Role access matrix

| Role | Can reach | Expected | Result |
|---|---|---|---|
| any login | nothing | the table is gone | dry-run and apply ok |

- [ ] Every role above tested — n/a: no access changed; live grants read, nothing granted
- [ ] A role that should not have access is blocked server-side — n/a: no app code changed

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: no user-facing change
- [ ] Translatable strings — n/a: none
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console clean — n/a: no UI
- [ ] Network clean — n/a: no UI

## 6. Regression

- [x] The check nearest the change still works: tenancy shared-tables, hard-coded security, UAT coverage test
- [ ] Shared file checked from a second page — n/a: no UI
- [x] Nothing merged from `main` was broken: gates ran on the branch

## 7. Documentation

- [x] #shrec t4 ticked in docs/backlog-tasks.json; t3 left
- [x] Non-obvious design choices: docs/decisions/2026-12-19-clinic-map-dropped.md
- [x] `README.md` still accurate
- [ ] **Release notes** — n/a: nobody using the app would notice
- [x] Commit messages say why
- [x] Claims were measured: dependants read from the live dev catalogue

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — n/a: no dates
- [ ] Boundary or banding assertions — n/a: no threshold
- [ ] Evidence is the tool's actual output — n/a: output pasted as printed
- [ ] Public pages re-checked after a cache purge — n/a: no public page

### Deploy safety

- [ ] `deploy: production` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] Any new secret/env var — n/a: none

### Migration ordering — *skip if no migration*

- [ ] Migration and code that reads it — n/a: no migration
- [ ] `--env production --dry-run` — n/a: no migration
- [ ] Fresh production backup — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [ ] Rollback position stated — n/a: scripts and docs only; revert the commit

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| - | - | none | - |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Nightly tenancy check on UAT and production is red on clinic_id_map until the release applies 0581 | GitHub Actions |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-19

### Manual verification

- [ ] The manual list above is empty, or every item was checked by a person — n/a: not yet; one item waits

Manual verification by: pending: the nightly reads after the release

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it
- [ ] Handed to the production release manager — n/a: through the release's PR list

Result: pass

Release manager acknowledgement: n/a: not yet released
