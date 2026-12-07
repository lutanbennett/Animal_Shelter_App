# Test plan: backup folder reachable

## Header

| | |
|---|---|
| Feature | A read-only check that the backup token can reach the folder it is pointed at |
| Backlog item | `docs/backlog.md` → `#bktok` |
| Branch / worktree | `claude/backup-folder-reachable` @ `C:\Development\Animal_Shelter_backup-folder-reachable` |
| Dev server | not started: no page changed |
| PR | opened from this branch |
| Tested by / date | Claude, 2026-12-07 |
| Carries a migration? | no |
| Tested at SHA | 0833a7ed1 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: `scripts/check-backup-reach.mjs` asks Google whether the configured backup token reaches the configured folder
- [x] Files/areas touched listed: the new script, `docs/platform-files-registry.json`, `README.md`, `docs/backlog.md`, one decision file
- [x] Cards affected identified: none; no app code, and neither Admin nor the public is affected
- [x] Anything explicitly **out of scope** written down: the 16 old dumps are identified and not deleted; local `--local` dumps are untouched

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` (run with `--all`) printed:

```
=== gates: typecheck exited 0 after 148s
=== gates: lint exited 0 after 186s
=== gates: test exited 0 after 62s
=== gates: build exited 0 after 236s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows read correctly — n/a: no migration
- [ ] Constraints exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: production, live folder, both lines PASS, exit 0 (about 7 seconds for all three environments)
- [ ] Data persists — n/a: the script writes nothing
- [ ] Create / edit / delete — n/a: read-only script, only `about.get`, `files.get`, `files.list`
- [x] Empty state renders sensibly: test and UAT have no backup token here and read NOT CHECKED
- [x] Invalid input is rejected with a readable message: the stale folder id then in the env file read as WRONG FOLDER ID, listed both `Backups` folders, exit 1
- [ ] Boundary cases — n/a: the 48-hour staleness, invalid_grant and no-network branches were not forced; they were read, not run

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| none | operator script, no page | not reachable from the app | n/a |

- [ ] Every login above tested — n/a: no page or action
- [ ] Server-side block — n/a: no page or action

## 5. Cross-cutting

- [ ] Nav entry — n/a: no UI
- [ ] Manual updated — n/a: operator tooling, documented in README
- [ ] Translatable strings — n/a: no UI strings
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console — n/a: no UI
- [ ] Network clean — n/a: no UI

## 6. Regression

- [x] The nearest thing still works: `check-backup-folder.mjs`, 9 PASS, exit 0
- [ ] Shared file from a second page — n/a: no shared app file touched
- [x] Nothing merged from `main` during `sync` was broken by this branch (gates run after the sync)

## 7. Documentation

- [ ] Backlog item ticked — n/a: the trash step is still open, so the item is reworded and tagged waiting on Lutan
- [x] Design choices in `docs/decisions/2026-12-07-backup-folder-reach-check.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: operator tooling, no shelter user would notice
- [x] Commit messages say why
- [x] Claims were measured: folder contents and dates come from the script's own output; what was not read is listed as not established

## 8. Pre-production gate

- [x] Tested SHA recorded in the header
- [ ] Deployed SHA matches — n/a: nothing deploys, operator script
- [ ] Deployed to test — n/a: not part of the Worker bundle
- [ ] Smoke-tested on test — n/a: not part of the Worker bundle
- [ ] Timezone behaviour — n/a: age is the difference of two instants, no calendar dates
- [ ] Boundary change assertions — n/a: no existing threshold changed
- [x] Evidence pasted is the tool's actual output
- [ ] Public pages — n/a: no page changed
- [ ] Production project ref line — n/a: no deploy
- [ ] strip-baked-env line — n/a: no deploy
- [ ] New secret — n/a: no new variable
- [ ] Migration and code together — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup before destructive migration — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [x] Rollback position stated: revert the PR; the edit to the operator PC's env file is outside git and its old value named a folder that does not resolve

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | minor | The new script was missing from the platform-files registry; lint and test failed | fixed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Trash the `Backups` folder under `Production (lanna) / Admin` (`1t1S7tR...`), never the one at the top of My Drive | cooperjaidee09 Drive |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-07

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Lutan to trash the old dump folder

Manual verification by: pending: Lutan to trash the old dump folder

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: nothing to deploy

Result: pass

Release manager acknowledgement: n/a: nothing to deploy
