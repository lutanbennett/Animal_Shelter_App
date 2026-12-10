# Feature test plan — menu-coverage-claim

## Header

| | |
|---|---|
| Feature | Correct CLAUDE.md's claims about check-menu-coverage.mjs and check-production.mjs; write Lutan's priorities rule into the plan-day skill (`#mcvst`) |
| Backlog item | `docs/backlog.md` → `#mcvst` (ticked) |
| Branch / worktree | `claude/menu-coverage-claim` @ `C:\Development\Animal_Shelter_menu-coverage-claim` |
| Dev server | not started — documents only |
| PR | pending: number known once opened |
| Tested by / date | Claude / 2026-12-10 |
| Carries a migration? | no |
| Tested at SHA | `e508cc514` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — one instrument claim in CLAUDE.md corrected, the second re-measured, and one planning rule added to the plan-day skill
- [x] Files/areas touched listed — `CLAUDE.md`, `.claude/skills/plan-day/SKILL.md` and `reference.md`, `docs/decisions/2026-12-10-menu-coverage-claim-corrected.md`, `docs/backlog.md`, `docs/backlog-tasks.json`, this plan
- [x] Roles affected identified — none: no code or policy changed
- [x] Anything explicitly **out of scope** written down — neither check script is edited; Lutan's card rule itself is untouched

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — branch cut from current `origin/main`; sync run before the PR
- [x] `node scripts/gates.mjs` ends with four exit codes. Output read from the file:

```
gates: typecheck=skipped lint=0 test=0 build=skipped
(typecheck and build skipped by the gate: no changed path is TypeScript or read by next build; lint 236s, test 106s)
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `apply-migrations.mjs --status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints exercised against real rows — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no UI surface, documents only
- [ ] Data persists — n/a: no UI surface
- [ ] Create / edit / delete all exercised — n/a: no UI surface
- [ ] Empty state renders sensibly — n/a: no UI surface
- [ ] Invalid input is rejected — n/a: no input
- [ ] Boundary cases checked — n/a: no UI surface

### Role access matrix

| Role | Can reach | Expected | Result |
|---|---|---|---|
| any | nothing changed | unchanged | n/a — no policy, grant or page changed |

- [ ] Every role above tested — n/a: no access rule changed
- [ ] A role that should not have access is blocked server-side — n/a: no access rule changed

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI surface
- [ ] Manual updated — n/a: no UI surface
- [ ] Translatable strings — n/a: no strings
- [ ] Mobile viewport (375px) — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no UI surface

## 6. Regression

- [ ] The pages nearest the change still work — n/a: no app file touched
- [ ] Any shared file touched checked from a second page — n/a: no app file touched
- [x] Nothing merged from `main` during `sync` was broken by this branch — gates run on the branch

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` — `#mcvst`, and its task entry removed per `check-backlog-tasks.mjs`; no other open item closed (searched `check-menu-coverage` and `check-production`)
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `2026-12-10-menu-coverage-claim-corrected.md`
- [x] `README.md` still accurate — it does not mention either passage
- [ ] **Release notes.** — n/a: a document correction; no user-visible change
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and decisions were measured, not reasoned** — both scripts opened; the 29 checks and 7 role-keyed counted from `scripts/lib/readonly-checks.mjs`

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — n/a: documents only, nothing deploys
- [ ] Smoke-tested on test — n/a: documents only
- [ ] **Timezone-sensitive behaviour proved** — n/a: no dates derived
- [ ] **Boundary or banding change** — n/a: none
- [ ] **Evidence pasted is the tool's actual output, unedited** — n/a: gates output above is unedited
- [ ] Public pages re-checked after a cache purge — n/a: public site untouched

### Deploy safety

- [ ] `deploy: production` line read — n/a: nothing deploys
- [ ] `strip-baked-env` seen — n/a: nothing deploys
- [ ] Any new secret/env var exists in production — n/a: none

### Migration ordering — *skip if no migration*

- [ ] Does this PR contain both a migration and code that reads it? — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Production backup — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [x] Rollback position stated — revert the commit; documents only

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | none | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | none — documents only | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-10

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person — empty: documents only

Manual verification by: n/a: documents only, no UI surface

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it
- [ ] Handed to the production release manager — n/a: no release step

Result: pass

Release manager acknowledgement: n/a: not yet released
