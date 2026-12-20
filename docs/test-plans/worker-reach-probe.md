# Feature test plan: worker-reach-probe

## Header

| | |
|---|---|
| Feature | Measure whether a Cloudflare Worker can reach a Meshnet machine |
| Backlog item | `docs/backlog.md` → #z04wr (task t9) |
| Branch / worktree | `claude/worker-reach-probe` |
| PR | this PR |
| Tested by / date | Claude, 2026-12-20 |
| Carries a migration? | no |
| Tested at SHA | 9ff447b97 |

## 1. Scope and risk

- [x] Change is described in one sentence: a throwaway Worker measured that Cloudflare cannot reach a Meshnet or home address; result recorded in a decision file, task ticked
- [x] Files touched: one decision file, one older decision file (prose corrected), `docs/backlog.md` (one passage), `docs/backlog-tasks.json`, this plan
- [x] Cards affected: none; no code, admin and public unaffected
- [x] Out of scope: building a tunnel, serving a model, any production or UAT setting

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged in cleanly (already up to date)
- [x] `node scripts/gates.mjs` ends with the four-gate line, all `0`:

```
=== gates: typecheck SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: lint SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: test SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: build SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
gates: typecheck=skipped lint=skipped test=skipped build=skipped
(docs-only diff, so gates.mjs skipped all four by design; --all not forced)
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `apply-migrations --status` reviewed — n/a: no migration
- [ ] `apply-migrations --dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints and defaults exercised against real rows — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no UI surface; the measurement itself is recorded in the decision file (3 runs of each attempt, public controls answering in the same runs)
- [ ] Data persists — n/a: no UI surface
- [ ] Create / edit / delete — n/a: no UI surface
- [ ] Empty state — n/a: no UI surface
- [ ] Invalid input — n/a: no UI surface
- [ ] Boundary cases — n/a: no UI surface

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| n/a | nothing changed | n/a | n/a |

- [ ] Every login above tested — n/a: no access change
- [ ] A login that should not have access is blocked — n/a: no access change

## 5. Cross-cutting

- [ ] Nav entry — n/a: no UI surface
- [ ] Manual updated — n/a: no UI surface
- [ ] Translatable strings — n/a: no strings
- [ ] Mobile viewport — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no UI surface

## 6. Regression

- [ ] Nearest pages still work — n/a: no code changed
- [ ] Shared file touched checked from a second page — n/a: no shared code file touched
- [ ] Every fault leaves a test — n/a: fixes no fault; a measurement, not a defect
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch (task t9 ticked in tasks file, passage corrected)
- [x] Non-obvious design choices added as `docs/decisions/2026-12-20-worker-cannot-reach-meshnet.md`
- [ ] `README.md` still accurate — n/a: nothing it describes changed
- [ ] **Release notes.** — n/a: no shelter user or Admin would notice; docs only
- [x] Commit messages say why, not just what
- [x] Claims in commit messages and decisions were measured, not reasoned; the one thing not measured (why the refusal is instant) is said so in the decision file

## 8. Pre-production gate

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — n/a: nothing to deploy
- [ ] Smoke-tested on test — n/a: nothing to deploy
- [ ] Timezone-sensitive behaviour — n/a: no date logic
- [ ] Boundary or banding change — n/a: none
- [ ] Evidence pasted is the tool's actual output — n/a: the gates block above is pasted unedited; no other evidence pasted
- [ ] Public pages re-checked — n/a: nothing public changed
- [ ] Deploy safety line read — n/a: nothing deployed
- [ ] strip-baked-env — n/a: nothing deployed
- [ ] New secret/env var — n/a: none added
- [ ] Migration plus code — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup for destructive migration — n/a: no migration
- [ ] Apply plan stated — n/a: no migration
- [ ] Rollback position — n/a: docs only; revert the commit

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 0 | none | none found | n/a |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-20

### Manual verification

- [ ] The manual list above is empty — n/a: nothing for a person to look at

Manual verification by: n/a: no surface to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: release manager's pre-deploy pass

Result: pass

Release manager acknowledgement: pending: release manager
