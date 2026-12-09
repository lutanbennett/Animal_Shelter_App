# Test plan: ai-quiet-pc-rule

## Header

| | |
|---|---|
| Feature | The quiet-PC contention rule, written where a planner reads it, and plan-day step 1's deploy guard line |
| Backlog item | `docs/backlog.md` → `#aiqpc` |
| Branch / worktree | `claude/ai-quiet-pc-rule` @ `C:\Development\Animal_Shelter_ai-quiet-pc-rule` |
| Dev server | not started: nothing to serve |
| PR | opened after this commit |
| Tested by / date | Claude (Sonnet 5.5), 2026-12-09 |
| Carries a migration? | no |
| Tested at SHA | 985a64624 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: a local model run and a build do not overlap while the model runs on this PC, and the planner is told how to slot such a stream
- [x] Files touched: `CLAUDE.md`, `.claude/skills/plan-day/SKILL.md` and `reference.md`, one decision file, the `#aiqpc` tick
- [ ] Cards affected — n/a: process documents only, no card behaviour
- [x] Out of scope: the guard script itself (`deploy-rechecks-docs-move`) and the `#z04wr` note (the planner files it)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — already up to date
- [x] `node scripts/gates.mjs` ran; typecheck and build were skipped by the script itself because no changed path reaches them

```
=== gates: typecheck SKIPPED — no changed path is TypeScript (--all forces it)
=== gates: lint exited 0 after 189s
=== gates: test exited 0 after 81s
=== gates: build SKIPPED — no changed path is read by next build (only documents, CI config or top-level scripts changed) (--all forces it)
gates: typecheck=skipped lint=0 test=0 build=skipped
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Both of Lutan's sentences are in `CLAUDE.md`, the decision file and `reference.md`; the rule carries "while the model runs on the development PC", read back as allowing AI work on a quiet machine and lapsing when the model moves
- [x] The step 1 line names the script as it stands in the sibling worktree (`scripts/guard-deploy-in-flight.mjs`, exit 0 clear, 1 running or cannot tell); read, not run
- [ ] Data persists, create/edit/delete, empty state, invalid input, boundaries, role access matrix — n/a: no app surface

## 5. Cross-cutting

- [ ] Nav, manual, translations, mobile, console, network — n/a: no app surface

## 6. Regression

- [x] `npm test` and lint pass
- [ ] Shared UI files and neighbouring pages — n/a: none touched

## 7. Documentation

- [x] `#aiqpc` ticked and its waiting tag removed
- [x] Decision file `docs/decisions/2026-12-09-quiet-pc-contention-rule.md`
- [ ] `README.md` — n/a: it does not describe planning rules
- [ ] **Release notes.** — n/a: it governs how work is planned, not what ships
- [x] Commit messages say why
- [x] Memory figures are quoted from the backlog item's own measurement of 2026-12-08, not re-measured here

## 8. Pre-production gate

- [ ] Deploy, smoke test, timezone, migration and rollback checks — n/a: nothing in the deployed build changes

## Defects found

None.

## Left for manual verification

None: there is nothing to look at.

## Sign-off

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (Sonnet 5.5)  Date: 2026-12-09

- [x] The manual list above is empty

Manual verification by: n/a: documents only, nothing to look at

- [x] Open defects: none
- [ ] Checklist pasted into the PR — n/a: linked from the PR body
- [ ] Handed to the production release manager — n/a: nothing deploys

Result: pass
