# Feature test plan — hdfls-ok

## Header

| | |
|---|---|
| Feature | The held-documents job is recorded OK when nothing is waiting or all filed, failed only on a real filing failure |
| Backlog item | `#hdfls` t1 (stays open until production shows OK) |
| Branch / worktree | `claude/hdfls-ok` @ `C:\Development\Animal_Shelter_hdfls-ok` |
| Dev server | n/a: Worker-only change |
| PR | pending: opened after this commit |
| Tested by / date | Claude / 2026-12-26 |
| Carries a migration? | no |
| Tested at SHA | `4bdcaf3ba` |

## 1. Scope and risk

- [x] One sentence: runHoldingDrain returns lines summariseStage reads, judged on each shelter's own answer
- [x] Files: worker/index.mjs, worker/writer-runs.mjs, worker/writer-runs.test.mjs, a decision file, the task note
- [x] Cards affected: none; no access change; admin and the public unaffected
- [x] Out of scope: the drain route and drainHeldFiles; other stages' verdicts

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — n/a-equivalent: branch cut from current main this session, nothing to merge
- [x] `node scripts/gates.mjs` — all four exit 0:

```
=== gates: typecheck exited 0 after 119s
=== gates: lint exited 0 after 308s
=== gates: test exited 0 after 162s
=== gates: build exited 0 after 584s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number — n/a: no migration
- [ ] Status reviewed — n/a: no migration
- [ ] Dry-run — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows unaffected — n/a: no migration
- [ ] Constraints exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration
- [ ] Security checks — n/a: no migration or access change

## 4. Functional checks

- [x] Happy path: unit tests, nothing waiting and all filed read OK
- [ ] Data persists — n/a: the run record is written by existing reportWriterRun, unchanged
- [ ] Create / edit / delete — n/a: no UI surface
- [ ] Empty state — n/a: covered by the nothing-waiting test above
- [x] Invalid input: a refused filing, a 500 and an unrecognised line all read failed
- [ ] Boundary cases — n/a: shelter cap of 20 unchanged

### Role access matrix

| Login | Can reach | Expected | Result |
|---|---|---|---|
| any | n/a | n/a: Worker cron, no login | n/a |

- [ ] Every row above tested — n/a: no login surface
- [ ] Blocked server-side — n/a: no access change

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI
- [ ] Manual updated — n/a: no user-visible change
- [ ] Translatable strings — n/a: none
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console clean — n/a: no UI
- [ ] Network clean — n/a: no UI

## 6. Regression

- [x] Other stages summariseStage judges (calendar-sweep, not due, stood aside, skipped, failed, status lines) re-read by the existing test, unchanged and passing
- [ ] Shared file touched checked elsewhere — n/a: summariseStage itself was not changed
- [x] Nothing merged from main was broken: no merge needed

## 7. Documentation

- [ ] Backlog item ticked — n/a: task stays open until production shows OK after the next release
- [x] Decision file 2026-12-26-holding-drain-recorded-by-shelter-answer.md
- [x] README.md still accurate
- [ ] **Release notes.** — n/a: a staff user would not see this; it changes only how a job is recorded
- [x] Commit messages say why
- [x] Claims measured: by test, not production

## 8. Pre-production gate

- [ ] Tested SHA is tip of main at deploy — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: none
- [ ] Boundary or banding change — n/a: none
- [ ] Evidence unedited — n/a: gates block pasted as printed
- [ ] Public pages re-checked — n/a: none touched
- [ ] Production deploy line read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secret/env var — n/a: none
- [ ] Migration and its reader in one PR — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup for destructive migration — n/a: no migration
- [ ] Apply plan stated — n/a: no migration
- [x] Rollback: revert the commit; lines return to the old shapes

## Defects found

| # | Severity | What | Status |
|---|---|---|---|

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | pending: production shows OK after the next release | System status, Scheduled jobs tile |

## Sign-off

- [x] Everything verifiable without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-26

- [ ] The manual list above is empty — n/a: one item waits on the next release

Manual verification by: pending: production shows OK after the next release

- [x] Open defects fixed or accepted
- [ ] Checklist pasted into the PR — n/a: PR body links it
- [ ] Handed to the release manager — n/a: through the release's PR list

Result: pass

Release manager acknowledgement: n/a: not yet released
