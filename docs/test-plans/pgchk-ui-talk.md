# Feature test plan: pgchk-ui-talk

## Header

| | |
|---|---|
| Feature | Page check instructions: the UI part is a conversation with Lutan |
| Backlog item | `#pgchk`, changed on the `backlog` branch; no task finished here |
| Branch / worktree | `claude/pgchk-ui-talk` @ `C:\Development\Animal_Shelter_pgchk-ui-talk` |
| Dev server | not started: documents only |
| PR | opened from this branch |
| Tested by / date | Claude (backlog manager session) / 2026-12-29 |
| Carries a migration? | no |
| Tested at SHA | this branch's commit |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what he asked for
- [x] Files touched: `docs/page-checks/README.md`, `_template.md`, one decision file, this plan
- [x] Cards affected: none
- [x] Out of scope: talking through the eight pages already checked (`#pgchk` t125)

## 2. Automated gates

- [ ] `node scripts/gates.mjs` — n/a: documents only, nothing imports them
- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration — n/a: none

## 4. Functional checks

- [x] The README and the form say the same thing about who does which part (read together)
- [x] Nothing left in either tells a stream to leave UI suggestions for t125

## 5. Cross-cutting

- [ ] Nav, manual, translations, mobile — n/a: documents

## 6. Regression

- [ ] **Every fault leaves a test.** — n/a: the fault was a written instruction, which no test reads

## 7. Documentation

- [ ] Backlog item ticked — n/a: the item stays open
- [x] Decision file added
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

Automated checks by: Claude (backlog manager session)  Date: 2026-12-29

Manual verification by: n/a: instructions for streams, no screen changes

### Result

Result: pass
