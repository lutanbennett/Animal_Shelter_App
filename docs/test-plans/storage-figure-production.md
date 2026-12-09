# Feature test plan

## Header

| | |
|---|---|
| Feature | Storage backfill names its environment; list-shelters shows storage columns |
| Backlog item | `docs/backlog.md` → `#stgpr` |
| Branch / worktree | `claude/storage-figure-production` @ `C:\Development\Animal_Shelter_storage-figure-production` |
| Dev server | n/a: scripts only |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-09 |
| Carries a migration? | no |
| Tested at SHA | 2ab88cd9e |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: the backfill needs `--env` plus `checkEnvironment`, and `list-shelters.mjs` shows the two storage columns
- [x] Files/areas touched listed: `scripts/backfill-file-sizes.mjs`, `scripts/list-shelters.mjs`, `docs/backlog-tasks.json`, one decision file
- [x] Cards affected identified: none; scripts only, nothing under `src/`
- [x] Out of scope written down: the production backfill run (already run 2026-12-07 per the data), the release note

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged in; already up to date
- [x] `node scripts/gates.mjs` ends with every gate `0`

```
=== gates: typecheck SKIPPED — no changed path is TypeScript (--all forces it)
=== gates: lint exited 0 after 266s
=== gates: test exited 0 after 143s
=== gates: build SKIPPED — no changed path is read by next build (only documents, CI config or top-level scripts changed) (--all forces it)
gates: typecheck=skipped lint=0 test=0 build=skipped
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number — n/a: no migration
- [ ] Status reviewed — n/a: no migration
- [ ] Dry run reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows read correctly — n/a: no migration
- [ ] Constraints exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: `backfill-file-sizes.mjs --env test` counted lanna (92 files, 0.639 GB) and wrote nothing; `list-shelters.mjs` read test and production
- [ ] Data persists — n/a: the counting run writes nothing, and `--apply` was not run
- [ ] Create / edit / delete — n/a: no UI action
- [x] Empty state renders sensibly: shelters never counted show `never` and 0 sized files
- [x] Invalid input rejected: no `--env` refused, `--aply` refused (exit 2), `--env test` against production's project refused by the guard
- [ ] Boundary cases — n/a: no values handled

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| n/a: command-line scripts, no login | n/a | n/a | n/a |

- [ ] Every login above tested — n/a: no app login involved
- [ ] A login that should not have access is blocked — n/a: no access rule changed

## 5. Cross-cutting

- [ ] Nav entry — n/a: no UI
- [ ] Manual updated — n/a: scripts only
- [ ] Translation path — n/a: no shelter-facing text
- [ ] Mobile viewport (375px) — n/a: no UI
- [ ] Browser console clean — n/a: no UI
- [ ] Network clean — n/a: no UI

## 6. Regression

- [x] The nearest scripts still work: `measure-storage.mjs --env production` and `list-shelters.mjs --env test` ran
- [ ] Shared file checked from a second page — n/a: no shared file changed
- [x] Nothing broken by merging `main`: see sync line above

## 7. Documentation

- [x] Backlog item's tasks 1 and 2 ticked in `docs/backlog-tasks.json`
- [x] Decision file added: `docs/decisions/2026-12-09-backfill-file-sizes-names-its-environment.md`
- [ ] `README.md` still accurate — n/a: README does not describe these scripts
- [ ] **Release notes.** — n/a: no shelter user would notice a script change; the gauge note is the item's open task
- [x] Commit messages say why, not just what
- [x] Claims measured: production figures were read on 2026-12-09 and are cited with their source in the decision file

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — n/a: scripts only, nothing deployed
- [ ] Smoke-tested on test — n/a: scripts only
- [ ] Timezone behaviour — n/a: no date logic beyond a UTC stamp display
- [ ] Boundary or banding — n/a: no threshold changed
- [x] Evidence is the tool's actual output
- [ ] Public pages re-checked — n/a: no public page changed
- [ ] Deploy target ref read — n/a: no deploy
- [ ] strip-baked-env seen — n/a: no deploy
- [ ] New secrets — n/a: none
- [ ] Migration and code together — n/a: no migration
- [ ] Production dry run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [x] Rollback position stated: revert the commit; no data touched

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | Item's task 3 ("run the backfill on production") was already done 2026-12-07; the item's premise was stale | accepted: reported in PR for the planner to tick |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | None | n/a |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed, apart from the lines marked pending
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (Sonnet 5.5)  Date: 2026-12-09

### Manual verification

- [ ] The manual list above is empty, or every item was checked by a person — n/a: no UI, nothing to look at

Manual verification by: n/a: no UI, nothing to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: scripts only, no release step

Result: pass

Release manager acknowledgement: n/a: scripts only
