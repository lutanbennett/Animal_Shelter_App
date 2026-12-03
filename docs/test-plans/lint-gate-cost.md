# Feature test plan — lint-gate-cost

## Header

| | |
|---|---|
| Feature | `check-migration-grants.mjs` scans each migration once (182 s to 2 s); lint gate's 299 s accounted for |
| Backlog item | `docs/backlog.md` → #lntgt |
| Branch / worktree | `claude/build-halt-gates` @ `C:\Development\Animal_Shelter_build-halt-gates` |
| Dev server | not started — no UI surface |
| PR | see PR |
| Tested by / date | Claude / 2026-12-03 |
| Carries a migration? | no |
| Tested at SHA | `69b22ff36` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: the 299 s is accounted for (182 s one check script, ~82 s ESLint rules, ~25 s the rest) and the largest part reduced
- [x] Files/areas touched listed: `scripts/check-migration-grants.mjs`, `docs/decisions/2026-12-03-lint-gate-cost.md`, `docs/backlog.md` (tick), this plan
- [ ] Cards affected identified — n/a: no card, page or permission touched; local gates runner only
- [x] Anything explicitly **out of scope** written down: no ESLint rule changed, no workflow change, `scripts/gates.mjs` untouched, build/typecheck not looked at

## 2. Automated gates

- [ ] `node scripts/worktree.mjs sync` — n/a: run again at merge time; nothing on main touches this script
- [x] `node scripts/gates.mjs` run to completion; typecheck and build skipped by the scoping, lint and test 0:

```
=== gates: lint exited 0 after 102s
=== gates: test exited 0 after 43s
gates: typecheck=skipped lint=0 test=0 build=skipped

```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints and defaults exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: the check prints `migration grants: ok (398 file(s) checked)` in 2 s
- [ ] Data persists — n/a: no data
- [ ] Create / edit / delete — n/a: no data
- [ ] Empty state renders sensibly — n/a: no UI surface
- [x] Invalid input is rejected: a scratch migration creating a table with no RLS and no grant exits 1 with both findings
- [ ] Boundary cases checked — n/a: function and view names from earlier files only, same `< n` filter as before

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| all | nothing in the app | unchanged | n/a: local script, no access change |

- [ ] Every login above tested — n/a: no app surface
- [ ] A login that should not have access is blocked server-side — n/a: no app surface

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI surface
- [ ] Manual updated — n/a: no UI surface
- [ ] Translatable strings — n/a: no strings
- [ ] Mobile viewport (375px) — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no UI surface

## 6. Regression

- [x] The pages nearest the change still work: the other 22 lint check scripts and ESLint still run in the same gate, exit 0
- [ ] Any shared file touched checked from a second page — n/a: no app file touched
- [ ] Nothing merged from `main` during `sync` was broken — n/a: sync merged nothing touching this script

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch
- [x] Non-obvious design choices added as a new file in `docs/decisions/`
- [ ] `README.md` still accurate — n/a: it does not describe the check
- [ ] **Release notes.** — n/a: a developer tool, no shelter user would notice
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned** — each part timed separately; 182 s to 2 s and lint 299 s to 102 s are loaded-machine readings

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded — n/a: no deployed artefact changes
- [ ] Deployed SHA matches — n/a: no deployed artefact changes

### On the deployed build

- [ ] Deployed to test — n/a: not part of any deploy
- [ ] Smoke-tested — n/a: not part of any deploy
- [ ] Timezone-sensitive behaviour proved — n/a: no dates derived
- [ ] Boundary or banding change — n/a: none
- [ ] Evidence pasted is the tool's actual output, unedited — n/a: the gates lines above are extracted unedited from the run's file
- [ ] Public pages re-checked — n/a: no public change

### Deploy safety

- [ ] `deploy:` line read — n/a: no deploy
- [ ] `strip-baked-env` seen — n/a: no deploy
- [ ] New secret/env var — n/a: none

### Migration ordering — *skip if no migration*

- [ ] Migration and reader together — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Destructive migration backup — n/a: no migration
- [ ] Apply plan — n/a: no migration

### Rollback

- [ ] Rollback position stated — n/a: revert the commit; nothing deployed

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | | none | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | none — no UI surface | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-03

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person — empty: no UI surface

Manual verification by: n/a: no UI surface, local script only

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it
- [ ] Handed to the production release manager — n/a: no deploy impact

Result: pass

Release manager acknowledgement: n/a: not yet released
