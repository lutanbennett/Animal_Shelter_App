# Feature test plan — ups-backstop-read

## Header

| | |
|---|---|
| Feature | `#upsbk`: when the UPS watcher's minute backstop fires, answered from `decide()`; the Pi's real UPS unit names recorded |
| Backlog item | `docs/backlog.md` → `#upsbk` (ticked) |
| Branch / worktree | `claude/ups-backstop-read` |
| Dev server | not started — no UI surface |
| Tested by / date | Claude / 2026-12-01 |
| Carries a migration? | no |
| Tested at SHA | `f281f9e09` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — a written answer, with the code quoted, to whether the minute backstop fires while the voltage is healthy (it does, deliberately)
- [x] Files/areas touched listed — `docs/decisions/2026-12-01-ups-backstop-read.md`, `docs/pi-hosting.md` (one paragraph), `docs/backlog.md` (tick), this plan
- [x] Cards affected identified — none; no code changed
- [x] Anything explicitly **out of scope** written down — no change to the watcher, nothing done on the Pi, `#gvnrr`'s hold-up not re-measured

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` — closing lines below

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 126s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 462s
=== gates: test — npm test
=== gates: test exited 0 after 98s
=== gates: build — npm run build
=== gates: build exited 0 after 421s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints and defaults exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end — the existing unit test pinning this behaviour ("the time backstop fires even while the voltage still looks healthy") passes in the test gate
- [ ] Data persists — n/a: nothing stored
- [ ] Create / edit / delete — n/a: no UI
- [ ] Empty state — n/a: no UI
- [ ] Invalid input — n/a: no input
- [ ] Boundary cases — n/a: no new behaviour; the existing test covers 89 and 90 minutes

### Role access matrix

- [ ] Every login above tested — n/a: no page
- [ ] A login that should not have access is blocked — n/a: no page

## 5. Cross-cutting

- [ ] Nav entry — n/a: no UI
- [ ] Manual updated — n/a: no UI
- [ ] Translatable strings — n/a: no UI
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console clean — n/a: no UI
- [ ] Network clean — n/a: no UI

## 6. Regression

- [ ] The pages nearest the change still work — n/a: documentation only
- [ ] Any shared file touched checked from a second page — n/a: no app file touched
- [x] Nothing merged from `main` during `sync` was broken by this branch — gates ran after the sync

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch**
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `2026-12-01-ups-backstop-read.md`
- [x] `README.md` still accurate — it does not cover the UPS watcher
- [ ] **Release notes.** — n/a: documentation only; no user, Admin or product administrator sees anything change
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned** — the code is quoted, and the Pi's units were read over ssh (`systemctl list-unit-files`, `list-units --all`, `ls -l` of the masked unit, a grep of the unit directories)

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA is the tip of `main` at deploy time — n/a: nothing to deploy
- [ ] Deployed SHA matches — n/a: nothing to deploy

### On the deployed build

- [ ] Deployed to test — n/a: nothing to deploy
- [ ] Smoke-tested — n/a: nothing to deploy
- [ ] **Timezone-sensitive behaviour proved** — n/a: nothing derives a date
- [ ] **Boundary or banding change** — n/a: no change
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited** — n/a: nothing deployed; the gates lines above are unedited
- [ ] Public pages re-checked — n/a: not touched

### Deploy safety

- [ ] Production project line read — n/a: nothing to deploy
- [ ] `strip-baked-env` seen — n/a: nothing to deploy
- [ ] New secret exists — n/a: none

### Migration ordering — *skip if no migration*

- [ ] Migration and code together — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration

### Rollback

- [ ] Rollback position stated — n/a: documentation only

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | info | The watcher is not installed on the Pi | for the planner: the one-time setup in `docs/pi-hosting.md` is Lutan's |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | none — no UI surface | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-01

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person — empty

Manual verification by: n/a: no UI surface, documentation only

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it
- [ ] Handed to the production release manager — n/a: nothing to release

Result: pass
