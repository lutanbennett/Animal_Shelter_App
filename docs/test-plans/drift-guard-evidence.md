# Feature test plan

## Header

| | |
|---|---|
| Feature | Drift guard states its evidence |
| Backlog item | `docs/backlog.md` → #drfts |
| Branch / worktree | `claude/drift-guard-evidence` @ `C:\Development\Animal_Shelter_drift-guard-evidence` |
| Dev server | n/a |
| PR | see PR |
| Tested by / date | Claude 2026-12-06 |
| Carries a migration? | no |
| Tested at SHA | 37518fa64 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: the runner message and doc comment now say name match only, no SQL compared
- [x] Files/areas touched listed: scripts/apply-migrations.mjs, src/lib/migration-drift.ts (comment), its test, backlog, decision file
- [ ] Cards affected identified — n/a: operator tooling, no card, no admin or public surface
- [x] Out of scope written down: no migration, no hash column, no run against any environment

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged in cleanly
- [x] `node scripts/gates.mjs` closing lines, as printed:

```
=== gates: typecheck exited 0 after 108s
=== gates: lint exited 0 after 237s
=== gates: test exited 0 after 128s
=== gates: build exited 0 after 371s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number is one above the highest on main — n/a: no migration
- [ ] status reviewed before applying — n/a: no migration
- [ ] dry-run reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints exercised in a harness — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: migration-drift tests pass (4, one new pinning the same-name failure path)
- [ ] Data persists — n/a: no stored data
- [ ] Create / edit / delete — n/a: no data
- [ ] Empty state — n/a: no UI
- [ ] Invalid input — n/a: no input
- [ ] Boundary cases — n/a: the ambiguous two-namesake case is in the new test

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | n/a | n/a: no UI | n/a |

- [ ] Every login above tested — n/a: no UI surface
- [ ] A login that should not have access is blocked — n/a: no UI surface

## 5. Cross-cutting

- [ ] Nav entry — n/a: no page
- [ ] Manual updated — n/a: operator tooling
- [ ] Translatable strings — n/a: console message for the operator
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console clean — n/a: no UI
- [ ] Network clean — n/a: no UI

## 6. Regression

- [x] Nearest code checked: health.ts imports only migrationDrift, which is unchanged; the three existing renumberedRows tests still pass
- [ ] Shared file loaded from another page — n/a: no shared UI file touched
- [x] Nothing merged from main during sync was broken by this branch: gates green after sync

## 7. Documentation

- [x] Backlog item ticked in docs/backlog.md on this branch
- [x] Decision file added: docs/decisions/2026-12-06-drift-guard-states-its-evidence.md
- [x] README.md still accurate
- [ ] **Release notes.** n/a: operator tooling; no shelter user sees the migration runner
- [x] Commit messages say why, not just what
- [x] Claims were measured, not reasoned: the schema_migrations columns come from the script's own DDL; tests were run

## 8. Pre-production gate

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: no dates involved
- [ ] Boundary or banding change — n/a: no threshold
- [ ] Evidence pasted is the tool's actual output — n/a: gates output above is verbatim
- [ ] Public pages re-checked — n/a: no public change
- [ ] Deploy line read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secret/env var — n/a: none
- [ ] Migration and reading code together — n/a: no migration
- [ ] production dry-run — n/a: no migration
- [ ] Backup for destructive migration — n/a: no migration
- [ ] Apply plan stated — n/a: no migration
- [ ] Rollback position — n/a: tooling message only; revert the commit

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | none | n/a |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

- [x] Everything verifiable without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-06

- [ ] Manual list empty — n/a: nothing for a person to look at

Manual verification by: n/a: operator tooling, nothing to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the plan file is in the PR
- [ ] Handed to the production release manager — n/a: not a release

Result: pass
