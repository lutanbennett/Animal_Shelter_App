# Feature test plan

## Header

| | |
|---|---|
| Feature | gates-scope-to-change |
| Backlog item | `docs/backlog.md` → `#gtsco` (item is on the `backlog` branch, not yet on `main`; planner ticks it after sync) |
| Branch / worktree | `claude/gates-scope-to-change` @ `C:\Development\Animal_Shelter_gates-scope-to-change` |
| Dev server | n/a: developer script, no page |
| PR | see PR |
| Tested by / date | Claude / 2026-12-03 |
| Carries a migration? | no |
| Tested at SHA | d63bda5cd |

## 1. Scope and risk

- [x] Change: the local `scripts/gates.mjs` skips gates a diff cannot affect, names each skip, `--all` forces all four
- [x] Files: `scripts/gates.mjs`, `scripts/check-docs-only.mjs` (extended, CI output unchanged), a decision file
- [x] Cards affected: none; admin and public unaffected (a developer tool)
- [x] Out of scope: CI workflows, `lint`'s 299 s (`#lntgt`), concurrency

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — pending sync not needed: branch cut from current `origin/main` (4dda2cb89)
- [x] gates line, `--all` run on d63bda5cd:

```
=== gates: typecheck exited 0 after 233s
=== gates: lint exited 0 after 592s
=== gates: test exited 0 after 95s
=== gates: build exited 0 after 465s
gates: typecheck=0 lint=0 test=0 build=0
```

Scoped run (scripts-only diff) on the same commit:

```
=== gates: typecheck SKIPPED — no changed path is TypeScript (--all forces it)
=== gates: lint exited 0 after 319s
=== gates: test exited 0 after 101s
=== gates: build SKIPPED — no changed path is read by next build (only documents, CI config or top-level scripts changed) (--all forces it)
gates: typecheck=skipped lint=0 test=0 build=skipped
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration, no schema change

## 4. Functional checks

- [x] Happy path: `scopeGates` returns docs-only → all four skipped; CI+top-level script → build and typecheck skipped; `scripts/lib`, `src/*.ts`, `.ts` anywhere, empty diff → nothing skipped (run in node, see PR)
- [ ] Data persists — n/a: no data
- [ ] Create / edit / delete — n/a: no data
- [ ] Empty state — n/a: an empty diff runs every gate (checked)
- [ ] Invalid input — n/a: unknown flag still exits 2 as before
- [ ] Boundary cases — n/a: unrecognised paths err towards running, checked with `scripts/lib/a.mjs`

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| n/a | n/a | developer tool | n/a |

- [ ] Every login tested — n/a: no app surface
- [ ] Server-side block — n/a: no app surface

## 5. Cross-cutting

- [ ] Nav entry — n/a: no UI
- [ ] Manual — n/a: no UI
- [ ] Translatable strings — n/a: no UI
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console — n/a: no UI
- [ ] Network — n/a: no UI

## 6. Regression

- [x] `check-docs-only.mjs` CI behaviour unchanged: only exports added; `main()` untouched (the full `--all` run and lint both pass)
- [x] Shared file `check-docs-only.mjs` also imported by gates.mjs, which ran from it
- [x] Nothing merged from `main` broke this branch

## 7. Documentation

- [ ] Backlog tick — n/a: `#gtsco` is not on `main` yet; the planner ticks it after the sync
- [x] Decision file `docs/decisions/2026-12-03-gates-scoped-to-the-change.md`
- [ ] README — n/a: it does not describe gates.mjs flags
- [ ] **Release notes.** n/a: a developer tool; no shelter user sees a change
- [x] Commit messages say why
- [x] Claims were measured: timings come from the runs above

## 8. Pre-production gate

- [ ] Tested SHA — deferred: release manager
- [ ] Deployed SHA — deferred: release manager
- [ ] Deployed to test — n/a: nothing deploys, a developer script
- [ ] Smoke test — n/a: nothing deploys
- [ ] Timezone — n/a: no dates
- [ ] Boundary assertions — n/a: path rules checked at the edges listed above
- [x] Evidence pasted is the tool's actual output, unedited
- [ ] Public pages — n/a: not touched
- [ ] Deploy line — n/a: no deploy
- [ ] Strip-baked-env — n/a: no deploy
- [ ] New secret — n/a: none
- [ ] Migration ordering — n/a: no migration
- [ ] Dry-run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback — n/a: revert the commit; nothing deployed

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | none | `--all` took 1385 s total against the 722 s quiet-machine figure; the machine was not quiet (load not logged by the run; another stream's work was likely present) | accepted: the figures below are not clean readings |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| none | | |

### Measurements (same commit d63bda5cd; machine load NOT logged during the runs, spot reading 85% CPU while lint ran, other streams' activity unknown, so these are indicative, not clean)

| Change | Before (all four) | After (scoped) |
|---|---|---|
| scripts-only (this branch's diff) | 1385 s (233+592+95+465) | 420 s (lint 319 + test 101; typecheck, build skipped) |
| docs-only | all four run (722 s quiet-machine baseline) | all four skipped, 0 s (rule unit-checked, not run end to end) |
| src/ change | all four | all four (nothing skipped, by construction; not re-run) |

## Sign-off

- [x] Everything verifiable without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-03

- [x] The manual list above is empty — n/a: nothing for a person to look at

Manual verification by: n/a: a developer script with no surface

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR links the file
- [ ] Handed to the production release manager — n/a: nothing deploys

Result: pass

Release manager acknowledgement: pending: not a release
