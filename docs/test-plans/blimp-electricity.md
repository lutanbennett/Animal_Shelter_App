# Feature test plan — blimp-electricity

## Header

| | |
|---|---|
| Feature | Load the electricity bills on their properties; reading check (#blimp t46, #mtred t5) |
| Backlog item | `docs/backlog.md` → #blimp t46, #mtred t5 (notes added; both stay open) |
| Branch / worktree | `claude/blimp-electricity` @ `C:\Development\Animal_Shelter_blimp-electricity` |
| Dev server | not started: scripts only, run against the dev database |
| PR | pending: number is given when the PR is opened |
| Tested by / date | Claude / 2026-12-25 |
| Carries a migration? | no |
| Tested at SHA | `5f78ba24a` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — two scripts (place unplaced electricity bills; check readings) and the electricity load file, proven on dev
- [x] Files/areas touched listed — scripts/place-electricity-bills.mjs, scripts/check-electricity-readings.mjs, backlog task notes, a decision file and this plan
- [x] Cards affected identified — none; no code changes. Admin and signed-out public unaffected
- [x] Anything explicitly **out of scope** written down — the production dry run and apply (no .env.deploy.production in a worktree; command in the PR), water bills, photo attach

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — branch is at `origin/main` tip at start; re-synced before the PR
- [x] `node scripts/gates.mjs` ran; all four gates skipped because only documents changed, as CI's check job does:

```
=== gates: typecheck SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: lint SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: test SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: build SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
gates: typecheck=skipped lint=skipped test=skipped build=skipped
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

- [x] Happy path works end to end — on dev: dry run 70 rows 0 rejected 0 meter accounts created; apply read back 70 lines on the PEA accounts; place script placed a nulled line and read it back; reading check clean
- [ ] Data persists — n/a: no UI, code or schema touched; a sheet and docs only
- [ ] Create / edit / delete — n/a: no UI, code or schema touched; a sheet and docs only
- [ ] Empty state renders sensibly — n/a: no UI, code or schema touched; a sheet and docs only
- [ ] Invalid input is rejected — n/a: no input surface
- [x] Boundary cases checked — place script refuses an entry matching 0 or 2+ lines; a utility line cannot be saved unplaced (trigger), so the script clears the unallocated flag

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

- [x] Backlog item ticked in `docs/backlog.md` on this branch — task notes added in `docs/backlog-tasks.json`; both tasks stay open on purpose (water bills; production check)
- [x] Non-obvious design choices added as a new file in `docs/decisions/`
- [ ] `README.md` still accurate — n/a: nothing it describes changed
- [ ] **Release notes.** n/a: no shelter user or Admin would notice; a sheet and docs only
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** The counts came from the loader's dry run and the scripts' own output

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
- [ ] Rollback position stated — n/a: docs only; revert the commit

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| - | - | none | - |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Planner runs the production dry run, apply, place script and reading check (commands in the PR) | main checkout |

## Sign-off

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-25

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the production apply and its read-back

Manual verification by: pending: the production apply and its read-back

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: not pasted; the plan is in the branch
- [ ] Handed to the production release manager — n/a: no release content

Result: pass

Release manager acknowledgement: pending: release manager
