# Test plan: #wsadd t9, backups to R2 only

## Header

| | |
|---|---|
| Feature | Database dumps go to Cloudflare R2 only |
| Backlog item | `docs/backlog.md` → #wsadd t9 |
| Branch / worktree | `claude/wsadd-restore` |
| Dev server | not used |
| PR | on this branch |
| Tested by / date | Claude, 2026-12-28 |
| Carries a migration? | no |
| Tested at SHA | this PR's head |

## 1. Scope and risk

- [x] One sentence: the backup job and the off-Pi status tile use R2, not Drive
- [x] Files: `scripts/backup.mjs`, `check-backup-reach.mjs`, `lib/runtime-config.mjs`, `src/lib/status/health.ts`, docs; `check-backup-folder.mjs` retired
- [x] Who is affected: Admin (System status) and whoever runs releases; no card changes
- [x] Out of scope: deleting old Drive dumps, a read-only R2 token, any deploy

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync`, `origin/main` merged cleanly
- [x] `node scripts/gates.mjs`, every gate 0

```
=== gates: typecheck exited 0 after 348s
=== gates: lint exited 0 after 331s
=== gates: test exited 0 after 251s
=== gates: build exited 0 after 301s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit

## 3. Schema and data

- [ ] All lines — n/a: no migration

## 4. Functional checks

- [ ] Happy path: a real nightly run with this code uploads to R2 — pending: the Pi gets it with the next release
- [ ] Off-Pi tile lists the real bucket — pending: the Worker gets `BACKUP_R2_*` with the next release's `--secrets` deploy
- [ ] Data persists — n/a: nothing is written by the app
- [ ] Create / edit / delete — n/a: no records; prune logic is unchanged and covered by `check-backup-prune.mjs`
- [ ] Empty state — n/a: not driven, needs a bucket; dev with no R2 settings returns the existing grey state by the code
- [x] Invalid input: `check-backup-reach.mjs --env test` with no R2 settings says NOT CHECKED; half-filled settings throw (`backup-r2.test.mjs`)
- [ ] Boundary cases — n/a: no new thresholds; the 2 and 3 day limits are unchanged
- [ ] Every login above tested — n/a: no access rule changed
- [ ] Blocked server-side — n/a: no access rule changed

## 5. Cross-cutting

- [ ] Nav entry — n/a: none added
- [ ] Manual updated — n/a: the manual does not say where backups are kept
- [x] Translatable strings changed in en, th and lo
- [ ] Mobile viewport — n/a: one tile sentence got shorter
- [ ] Browser console — n/a: server-side change
- [ ] Network — n/a: server-side change

## 6. Regression

- [x] `check-backup-encryption.mjs`, `check-platform-files.mjs`, `check-runtime-config.mjs`, `check-backlog-tasks.mjs`, `backup-r2.test.mjs` pass
- [ ] Shared file checked from a second page — n/a: no shared UI file
- [x] Every fault leaves a test: no fault fixed; `scripts/backup-r2.test.mjs` pins that neither side uses Drive
- [x] Nothing from `main` broken by this branch

## 7. Documentation

- [x] Task t9 ticked in `docs/backlog-tasks.json`
- [x] Decision file added
- [x] `README.md` updated
- [x] **Release notes.** One admin-only line added, saying the job changes when the release reaches the Pi
- [x] Commit messages say why
- [x] Claims were measured: no workflow or release step called the retired check (grep)

## 8. Pre-production gate

- [ ] Tested SHA is tip of main — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke test — deferred: release manager
- [ ] Timezone behaviour — n/a: dump times are UTC instants from the file name
- [ ] Boundary bands — n/a: unchanged
- [ ] Evidence is unedited — n/a: no results table
- [ ] Public pages — n/a: none touched
- [ ] Production ref read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] Worker has `BACKUP_R2_*` (deploy with `--secrets`) — deferred: release manager
- [ ] Migration and code together — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Destructive migration backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [x] Rollback: `deploy-pi.sh --ref <old sha>` restores the Drive upload; nothing on Drive was removed

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-28

- [ ] The manual list above is empty — n/a: nothing for a person to look at before the release

Manual verification by: n/a: no page to look at until the release

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the file is in the PR
- [ ] Handed to the production release manager — pending: with the next release

Result: pass

Release manager acknowledgement: pending: next release
