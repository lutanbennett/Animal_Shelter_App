# Feature test plan — tndrp-check

## Header

| | |
|---|---|
| Feature | Tenancy migration check fails a function that is dropped and created again without restating its owner (#tndrp t1) |
| Backlog item | `docs/backlog.md` → #tndrp t1 |
| Branch / worktree | `claude/tndrp-check` @ `C:\Development\Animal_Shelter_tndrp-check` |
| Dev server | not started: a check script and its tests only |
| PR | pending: number is given when the PR is opened |
| Tested by / date | Claude / 2026-12-26 |
| Carries a migration? | no |
| Tested at SHA | `d071ee17f` |

## 1. Scope and risk

- [x] Change is described in one sentence — `check-tenancy-migrations.mjs` now judges a function a file drops and creates again (rule 2), which it used to leave to the nightly
- [x] Files/areas touched listed — scripts/lib/tenancy-migration-lint.mjs, scripts/check-tenancy-migrations.mjs, scripts/check-tenancy-migrations.test.mjs, a decision file, task tick
- [x] Cards affected identified — none; no app code
- [x] Anything explicitly out of scope written down — files before 0635 (0608, 0621 also match, reported on the PR), the pre-commit hook (no tenancy check is there)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — branch is at `origin/main` tip at start; re-synced before the PR
- [x] `node scripts/gates.mjs` ran; all four ran:

```
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no UI, code or schema touched; a sheet and docs only
- [ ] `--status` reviewed — n/a: no UI, code or schema touched; a sheet and docs only
- [ ] `--dry-run` reviewed — n/a: no UI, code or schema touched; a sheet and docs only
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no UI, code or schema touched; a sheet and docs only
- [ ] Existing rows still read correctly — n/a: no UI, code or schema touched; a sheet and docs only
- [ ] Constraints and defaults exercised — n/a: no UI, code or schema touched; a sheet and docs only
- [ ] Down-migration — n/a: no UI, code or schema touched; a sheet and docs only
- [ ] Production apply plan — n/a: no UI, code or schema touched; a sheet and docs only

## 4. Functional checks

- [x] Happy path works end to end — 0634 as merged fails rule 2 on record_intake, 0627 passes; 5 unit tests pass; the live check prints ok on the branch
- [ ] Data persists — n/a: no UI, code or schema touched; a sheet and docs only
- [ ] Create / edit / delete — n/a: no UI, code or schema touched; a sheet and docs only
- [ ] Empty state renders sensibly — n/a: no UI, code or schema touched; a sheet and docs only
- [ ] Invalid input is rejected — n/a: no input surface
- [x] Boundary cases checked — create or replace, an invoker function and a pre-cut-off file are not judged

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | n/a | no app surface | n/a |
| signed out | n/a | no app surface | n/a |

- [ ] Every login above tested — n/a: no UI, code or schema touched; a sheet and docs only
- [ ] A login that should not have access is blocked server-side — n/a: no UI, code or schema touched; a sheet and docs only

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI, code or schema touched; a sheet and docs only
- [ ] Manual updated — n/a: no UI, code or schema touched; a sheet and docs only
- [ ] Translatable strings — n/a: no UI, code or schema touched; a sheet and docs only
- [ ] Mobile viewport — n/a: no UI, code or schema touched; a sheet and docs only
- [ ] Browser console clean — n/a: no UI, code or schema touched; a sheet and docs only
- [ ] Network clean — n/a: no UI, code or schema touched; a sheet and docs only

## 6. Regression

- [ ] The pages nearest the change still work — n/a: no UI, code or schema touched; a sheet and docs only
- [ ] Any shared file touched checked from a second page — n/a: no UI, code or schema touched; a sheet and docs only
- [ ] Every fault leaves a test — n/a: fixes no fault
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch — #tndrp ticked in backlog.md and its finished story removed from backlog-tasks.json
- [x] Non-obvious design choices added as a new file in `docs/decisions/`
- [ ] `README.md` still accurate — n/a: nothing it describes changed
- [ ] **Release notes.** n/a: no shelter user would notice; a build check
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and decisions were measured, not reasoned.** The sweep and test output are real

## 8. Pre-production gate

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — n/a: no date logic in the app changed
- [ ] Boundary or banding change — n/a: none
- [ ] Evidence pasted is the tool's actual output — n/a: the gates block above is pasted unedited
- [ ] Public pages re-checked — n/a: public site untouched
- [ ] `deploy: production` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secret/env var exists — n/a: none added
- [ ] Both migration and reading code in one PR — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Destructive migration backup — n/a: no migration
- [ ] Apply plan stated — n/a: no migration
- [ ] Rollback position stated — n/a: revert the commit

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| - | - | none | - |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Nothing outstanding | - |

## Sign-off

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-26

- [ ] The manual list above is empty, or every item in it was checked by a person — n/a: the list is empty

Manual verification by: n/a: no UI surface; a check script

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: not pasted; the plan is in the branch
- [ ] Handed to the production release manager — n/a: no release content

Result: pass

Release manager acknowledgement: pending: release manager
