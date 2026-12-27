# Test plan: vtmod-design

## Header

| | |
|---|---|
| Feature | Recommended design for a vet and clinic screen across shelters (document only) |
| Backlog item | `docs/backlog.md` → `#vtmod` t1 |
| Branch / worktree | `claude/vtmod-design` @ `C:\Development\Animal_Shelter_vtmod-design` |
| Dev server | n/a, none started |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-27 |
| Carries a migration? | no |
| Tested at SHA | fe2673a2c |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: a decision file recommending a design, answering all six points
- [x] Files/areas touched listed: the decision file, this plan, `docs/backlog-tasks.json`
- [ ] Cards affected identified — n/a: no card changes; the design proposes new ones for later
- [x] Anything explicitly **out of scope** written down: nothing is built, no migration, no app code

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ran; all four gates skipped themselves because only documents changed, exit code 0:

```
=== gates: typecheck SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: lint SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: test SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: build SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
gates: typecheck=skipped lint=skipped test=skipped build=skipped
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number — n/a: no migration
- [ ] Migration status reviewed — n/a: no migration
- [ ] Dry run reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [ ] Happy path — n/a: no UI surface, a design document only
- [ ] Data persists — n/a: no UI surface
- [ ] Create / edit / delete — n/a: no UI surface
- [ ] Empty state — n/a: no UI surface
- [ ] Invalid input — n/a: no UI surface
- [ ] Boundary cases — n/a: no UI surface
- [ ] Every login above tested — n/a: no access changes
- [ ] A login that should not have access is blocked — n/a: no access changes

## 5. Cross-cutting

- [ ] Nav entry — n/a: no UI surface
- [ ] Manual updated — n/a: nothing built
- [ ] Translatable strings — n/a: no strings
- [ ] Mobile viewport — n/a: no UI surface
- [ ] Browser console — n/a: no UI surface
- [ ] Network — n/a: no UI surface

## 6. Regression

- [ ] Nearby pages — n/a: no code changed
- [ ] Shared files — n/a: no code changed
- [ ] **Every fault leaves a test.** — n/a: no fault is fixed
- [ ] Nothing merged from main was broken — n/a: no code changed

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` — n/a: the story stays open for t2; task t1 is ticked in `docs/backlog-tasks.json`
- [x] Non-obvious design choices added as a new file in `docs/decisions/`
- [ ] `README.md` still accurate — n/a: nothing it describes changed
- [ ] **Release notes.** — n/a: a design document, nobody using the system would see it
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** Table, column, policy, index and card facts were read on dev; earlier history was read from the decision files

## 8. Pre-production gate

- [ ] Tested SHA recorded — n/a: documents only, nothing is deployed
- [ ] Deployed SHA matches — n/a: nothing is deployed
- [ ] Deployed to test — n/a: nothing is deployed
- [ ] Smoke-tested — n/a: nothing is deployed
- [ ] **Timezone-sensitive behaviour proved** — n/a: no code
- [ ] **Boundary assertions** — n/a: no code
- [ ] **Evidence is the tool's actual output** — n/a: no deploy evidence
- [ ] Public pages re-checked — n/a: no code
- [ ] `deploy: production` line read — n/a: nothing is deployed
- [ ] `strip-baked-env` seen — n/a: nothing is deployed
- [ ] New secret/env var — n/a: none
- [ ] Migration and code ordering — n/a: no migration
- [ ] Production dry run — n/a: no migration
- [ ] Production backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback position — n/a: documents only, revert the commit

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-27

### Manual verification

- [ ] The manual list above is empty — n/a: nothing to look at; Lutan's review of the design is task t2

Manual verification by: n/a: no UI surface, a design document only

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the file is in the PR itself
- [ ] Handed to the production release manager — n/a: documents only, nothing to deploy

Result: pass
