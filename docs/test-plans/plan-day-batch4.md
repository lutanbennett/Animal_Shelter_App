# Feature test plan: plan-day-batch4

## Header

| | |
|---|---|
| Feature | Plan-day: page checks become a fourth batch of three, run together with Lutan |
| Backlog item | none: a process change to the plan-day skill, asked by Lutan 2026-12-29 |
| Branch / worktree | `claude/plan-day-batch4` @ `C:\Development\Animal_Shelter_plan-day-batch4` |
| Dev server | not started: documents only |
| PR | opened from this branch |
| Tested by / date | Claude (planner session) / 2026-12-29 |
| Carries a migration? | no |
| Tested at SHA | this branch's commit |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what he asked for
- [x] Files touched: `.claude/skills/plan-day/SKILL.md`, this plan
- [x] Cards affected: none
- [x] Out of scope: how a page check itself is run (docs/page-checks/README.md, unchanged)

## 2. Automated gates

- [ ] `node scripts/gates.mjs` — n/a: documents only, nothing imports them
- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration — n/a: none

## 4. Functional checks

- [x] The new paragraph quotes his words and states the fourth batch, the start-together rule and the reason
- [x] Nothing else in the skill puts a #pgchk task into batches 1 to 3 (grep pgchk SKILL.md: only the new paragraph)

## 5. Cross-cutting

- [ ] Nav, manual, translations, mobile — n/a: documents

## 6. Regression

- [ ] **Every fault leaves a test.** — n/a: the fault was a written instruction, which no test reads

## 7. Documentation

- [ ] Backlog item ticked — n/a: the item stays open
- [ ] Decision file added — n/a: the rule and his words are in the skill itself, which is where a planner reads it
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

Automated checks by: Claude (planner session)  Date: 2026-12-29

Manual verification by: n/a: instructions for streams, no screen changes

### Result

Result: pass
