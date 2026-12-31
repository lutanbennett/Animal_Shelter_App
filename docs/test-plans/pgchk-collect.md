# Feature test plan: pgchk-collect

## Header

| | |
|---|---|
| Feature | Page reviews file agreed changes on one shared item instead of building them |
| Backlog item | `#pgchk` (stays open; its wording changed on the backlog branch) |
| Branch / worktree | `claude/pgchk-collect` @ `C:\Development\Animal_Shelter_pgchk-collect` |
| Dev server | not started: documents only |
| PR | opened from this branch |
| Tested by / date | Claude (backlog session) / 2026-12-31 |
| Carries a migration? | no |
| Tested at SHA | this branch's commit |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what he asked for
- [x] Files touched: `.claude/skills/plan-day/SKILL.md`, `docs/page-checks/README.md`, `docs/page-checks/_template.md`, one decision file, this plan
- [x] Cards affected: none
- [x] Out of scope: what a page check measures, and the finished result files, which keep their old column

## 2. Automated gates

- [ ] `node scripts/gates.mjs` — n/a: documents only, nothing imports them
- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration — n/a: none

## 4. Functional checks

- [x] The guide, the form and the planner's skill all say a review builds nothing and where agreed changes go
- [x] No instruction is left telling a review to build (searched the skill, README and template for "build")

## 5. Cross-cutting

- [ ] Nav, manual, translations, mobile — n/a: documents

## 6. Regression

- [ ] **Every fault leaves a test.** — n/a: the fault was a written instruction, which no test reads

## 7. Documentation

- [ ] Backlog item ticked — n/a: the item stays open
- [x] Decision file added: `docs/decisions/2026-12-31-page-reviews-collect-changes.md`
- [ ] **Release notes.** — n/a: instructions for streams; nothing in the app changes

## 8. Pre-production gate

- [ ] Deployed and verified — n/a: nothing deploys

## Defects found

None.

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Nothing in the app to look at | n/a |

## Sign-off

- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (backlog session)  Date: 2026-12-31

Manual verification by: n/a: instructions for streams, no screen changes

### Result

Result: pass
