# Feature test plan

## Header

| | |
|---|---|
| Feature | Record the three unrecorded shared tables and add rule 4 (a new public table needs a shelter_id or a registry entry) to the tenancy-migrations PR check |
| Backlog item | `docs/backlog.md` → **THE NIGHTLY CHECK THAT EVERY TABLE BELONGS TO A SHELTER HAS FAILED SINCE 2026-12-15** (stays open: t3 waits on the first green nightly) |
| Branch / worktree | `claude/shrec-registry` @ `C:\Development\Animal_Shelter_shrec-registry` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3007` |
| PR | n/a: written before the PR existed |
| Tested by / date | Claude / 2026-12-19 |
| Carries a migration? | no |
| Tested at SHA | `f2ad08a60` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: three tables recorded as shared on purpose, and a CI rule that fails a new public table with neither a shelter_id nor a record
- [x] Files/areas touched listed: `docs/tenancy-shared-tables-registry.json`, `scripts/check-tenancy-migrations.mjs`, `scripts/lib/tenancy-migration-lint.mjs`, `scripts/check-tenancy-catalogue.test.mjs`, docs
- [ ] Cards affected identified — n/a: no app behaviour changes; check scripts and a registry only
- [x] Out of scope written down: dropping `clinic_id_map` (a migration), any alert for a red nightly, production's live read

## 2. Automated gates

- [ ] `node scripts/worktree.mjs sync` — n/a: see the gates block, run on the branch as it stood
- [x] `node scripts/gates.mjs` ends with the closing line below, each exit code read from the file:

```
=== gates: typecheck exited 0 after 154s
=== gates: lint exited 0 after 247s
=== gates: build exited 0 after 516s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `apply-migrations.mjs --status` reviewed — n/a: no migration
- [ ] `apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints and defaults exercised against real rows — n/a: no migration
- [ ] Down-migration written — n/a: no migration
- [ ] Production apply plan stated — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: `check-tenancy-shared-tables.mjs` on dev went from NOT CLEAN (3 UNRECORDED) to `136 scoped, 26 unscoped, 26 recorded` / `every unscoped table is recorded`
- [x] Data persists — n/a in kind; the registry is a committed file and the check re-read it
- [ ] Create / edit / delete exercised — n/a: no UI
- [ ] Empty state — n/a: no UI
- [x] Invalid input is rejected: fixtures through the CLI, a table with neither shelter_id nor record exits 1 with rule 4; with a column, registered, `private.` schema, or a column added later in the file all exit 0; unit test added
- [x] Boundary cases: `--base origin/main` and the last ten migrations as new gave no false alarm; rule is judged from 0392 so older files do not fire

### Role access matrix

| Role | Can reach | Expected | Result |
|---|---|---|---|
| any login | nothing new | the three tables have no grant to anon or authenticated (read from dev) | confirmed on dev |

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

- [x] The check nearest the change still works: `check-tenancy-catalogue.test.mjs` passes and the existing migrations pass the PR check
- [ ] Shared file checked from a second page — n/a: no UI
- [x] Nothing merged from `main` was broken: gates ran on the branch

## 7. Documentation

- [x] Backlog tasks t1 and t2 ticked in `docs/backlog-tasks.json`; t3 added; the item stays open
- [x] Non-obvious design choices: `docs/decisions/2026-12-19-shrec-registry.md`
- [x] `README.md` still accurate
- [ ] **Release notes** — n/a: no shelter user would notice; a registry and a CI check
- [x] Commit messages say why
- [x] Claims were measured: grants and policies read from the live dev catalogue, not the SQL text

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
| 1 | minor | A scratch fixture loop of mine deleted the migration files from my working tree (glob did not expand) | fixed: restored with git checkout, nothing committed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | First nightly run green on production (stream could not read production) | GitHub Actions, tenancy nightly |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-19

### Manual verification

- [ ] The manual list above is empty, or every item was checked by a person — n/a: not yet; one item waits

Manual verification by: pending: the production nightly read

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it
- [ ] Handed to the production release manager — n/a: through the release's PR list

Result: pass

Release manager acknowledgement: n/a: not yet released
