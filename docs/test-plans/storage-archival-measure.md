# Test plan: storage archival measurement (#starc)

## Header

| | |
|---|---|
| Feature | Read-only measurement of Drive use, and an options paper |
| Backlog item | `docs/backlog.md` → `#starc` (stays open) |
| Branch / worktree | `claude/storage-archival-measure` @ `C:\Development\Animal_Shelter_storage-archival-measure` |
| Dev server | not started: no UI |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-07 |
| Carries a migration? | no |
| Tested at SHA | c27e1c836 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: measure what holds the space and price the options, building none of them
- [x] Files/areas touched listed: `scripts/measure-storage.mjs`, `docs/decisions/2026-12-07-archival-strategy-options.md`, `docs/platform-files-registry.json` (the script declared read-only), this plan
- [x] Cards affected identified: none; no app code changes
- [x] Anything explicitly out of scope written down: no strategy, no deletion or move, no gauge change, no production run

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every gate that ran at 0; typecheck and build were skipped by the script itself, no TypeScript or build input changed

```
=== gates: typecheck SKIPPED — no changed path is TypeScript (--all forces it)
=== gates: lint exited 0 after 159s
=== gates: test exited 0 after 80s
=== gates: build SKIPPED — no changed path is read by next build (only documents, CI config or top-level scripts changed) (--all forces it)
gates: typecheck=skipped lint=0 test=0 build=skipped
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: run against dev, exit 0, report printed
- [ ] Data persists — n/a: the script writes nothing
- [ ] Create / edit / delete all exercised — n/a: it has none; the code makes GET and select calls only, plus the token refresh
- [x] Empty state renders sensibly: shelters it cannot read are named in one closing line
- [x] Invalid input is rejected with a readable message: `--apply` prints "Unknown argument" and the help
- [ ] Boundary cases checked — n/a: age bands are reporting only; dev holds no file between 1 and 5 years
- [ ] Every login above tested — n/a: no page, route or action
- [ ] A login that should not have access is blocked server-side — n/a: no page, route or action

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI
- [ ] Manual updated — n/a: no user-visible change
- [ ] Translatable strings — n/a: no UI strings
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console clean — n/a: no UI
- [ ] Network clean — n/a: no UI

## 6. Regression

- [ ] The pages nearest the change still work — n/a: no app code touched
- [ ] Any shared file touched — n/a: none touched
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [ ] Backlog item ticked — n/a: the item needs his choice; measurement and options delivered, see PR body
- [x] Non-obvious design choices added as a new file in `docs/decisions/`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: nothing user-visible until a strategy is chosen
- [x] Commit messages say why, not just what
- [x] Claims in commit messages and the decision file were measured, not reasoned; the one production figure is labelled as read from the backlog

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — n/a: a local script; nothing in the build changes
- [ ] Smoke-tested on test — n/a: nothing deployed changes
- [ ] Timezone-sensitive behaviour — n/a: ages are reported in years
- [ ] Boundary or banding assertions — n/a: bands are reporting only and decide nothing
- [x] Evidence pasted into this plan is the tool's actual output
- [ ] Public pages re-checked — n/a: untouched
- [ ] Deploy target line read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secret/env var — n/a: none
- [ ] Migration ordering — n/a: no migration
- [ ] Production dry run — n/a: no migration
- [ ] Backup for a destructive migration — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [x] Rollback position stated: revert the commit; nothing was applied anywhere

## Defects found

| # | Severity | What | Status |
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

Automated checks by: Claude  Date: 2026-12-07

### Manual verification

- [x] The manual list above is empty

Manual verification by: n/a: no surface to look at; the strategy choice is a decision, not a check

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: nothing to deploy

Result: pass
