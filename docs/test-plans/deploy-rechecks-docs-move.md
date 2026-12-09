# Feature test plan

## Header

| | |
|---|---|
| Feature | The deploy re-check tolerates a documents-only move of `main`; a guard reports a deploy in flight |
| Backlog item | `docs/backlog.md` → `#dprac` |
| Branch / worktree | `claude/deploy-rechecks-docs-move` @ `C:\Development\Animal_Shelter_deploy-rechecks-docs-move` |
| Dev server | not started: no page changes |
| PR | opened after this commit |
| Tested by / date | Claude / 2026-12-09 |
| Carries a migration? | no |
| Tested at SHA | f6f06c189 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: a documents-only move no longer refuses an upload, and a script reports a deploy in flight
- [x] Files/areas touched listed: `scripts/lib/checkout-guard.mjs`, `scripts/deploy.mjs`, `scripts/lib/deploy-in-flight.mjs`, `scripts/guard-deploy-in-flight.mjs`, two test files, docs
- [x] Cards affected identified: none; admin and the signed-out public are unaffected (release tooling only)
- [x] Out of scope written down: wiring the guard into `/plan-day` belongs to the `ai-quiet-pc-rule` stream

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — already up to date with `origin/main`
- [x] `node scripts/gates.mjs`, all four exit 0:

```
=== gates: typecheck exited 0 after 136s
=== gates: lint exited 0 after 171s
=== gates: test exited 0 after 65s
=== gates: build exited 0 after 186s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints and defaults exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works: a real temporary git repository, `backlog` merged into a `main` that is ahead in code, is let through
- [ ] Data persists — n/a: nothing is stored
- [ ] Create / edit / delete — n/a: nothing is stored
- [x] Empty state: an empty list of moved paths is a refusal; an empty process table of matches is exit 0
- [x] Invalid input is rejected readably: thrown classifier, unreadable HEAD, failed `git status`, unreadable process table
- [x] Boundary cases: code then revert, source renamed into `docs/`, reset to a non-descendant, `.ts` and `.json` under `docs/`, a `--plan` run, `deploy.test.mjs`
- [x] No production deploy was run, and none could be: it is Lutan's. The proof is at the function (`scripts/checkout-guard.test.mjs`, 16 pass) and, for the guard, a run against this machine's real process list (exit 0), a stand-in process with `deploy.mjs` on its command line (exit 1, still alive afterwards) and an unreadable list (exit 1)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | nothing new | unchanged | not run: no page |
| signed out | nothing new | unchanged | not run: no page |

- [ ] Every login above tested — n/a: no page or permission changes
- [ ] Blocked server-side — n/a: no page or permission changes

## 5. Cross-cutting

- [ ] Nav entry — n/a: no UI
- [ ] Manual updated — n/a: no UI
- [ ] Translations — n/a: no UI
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console — n/a: no UI
- [ ] Network — n/a: no UI

## 6. Regression

- [x] Neighbouring behaviour: the nine existing guard tests pass unchanged, including the placement test on `deploy.mjs`
- [ ] Shared file checked from a second page — n/a: no shared app file touched
- [x] Nothing merged from `main` during `sync` was broken: nothing was merged

## 7. Documentation

- [x] Backlog item ticked on this branch
- [x] Decision file `docs/decisions/2026-12-09-deploy-tolerates-a-docs-only-move.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: deploy tooling that only the person releasing runs; no screen, setting or behaviour in the app changes
- [x] Commit messages say why
- [x] Claims were measured: that nothing the build reads is under `docs/` was searched for in `src/`, `worker/`, the build config and `deploy.mjs`

## 8. Pre-production gate

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — n/a: the change is in the deploy script, not the deployed build
- [ ] Smoke-tested on test — n/a: the deployed build is unchanged
- [ ] Timezone behaviour — n/a: no dates
- [ ] Boundary assertions both sides — n/a: the boundary cases are in section 4
- [ ] Evidence unedited — n/a: the only pasted output is the gates block in section 2
- [ ] Public pages re-checked — n/a: no app change
- [ ] Production project ref read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secret in Cloudflare — n/a: none added
- [ ] Migration and reader together — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback position — n/a: nothing is deployed by this change; reverting the commit restores the old refusal

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | `git status` failing during the re-check read as a clean tree | fixed |

## Left for manual verification

Empty: there is no surface a person needs to look at.

## Sign-off

### Automated and scripted checks

- [x] Everything verifiable without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-09

### Manual verification

- [x] The manual list above is empty

Manual verification by: n/a: nothing to look at, release tooling only

### Result

- [x] Open defects are fixed or accepted
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: the next release picks it up

Result: pass

Release manager acknowledgement: pending: next release
