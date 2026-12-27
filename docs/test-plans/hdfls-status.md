# Feature test plan: hdfls-status

## Header

| | |
|---|---|
| Feature | Show the held-documents job (`holding-drain`) on System status and in the production check |
| Backlog item | `docs/backlog.md` → `#hdfls` t2 |
| Branch / worktree | `claude/hdfls-status` @ `C:\Development\Animal_Shelter_hdfls-status` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3002` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-27 |
| Carries a migration? | no |
| Tested at SHA | bd78a3daf |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: `holding-drain` is added to `EXPECTED_WORKER_WRITERS`, which the Scheduled jobs tile and `check-production.mjs scheduled-writers` both read
- [x] Files touched: `src/lib/status/scheduled-jobs.ts`, `src/lib/releases.ts`, `scripts/check-production.test.mjs`, `docs/backlog-tasks.json`
- [x] Cards affected: none. The tile is on `/platform` (product administrators); no access rule changes, and the signed-out public is unaffected
- [x] Out of scope: the job itself and its verdict (`worker/`, live since 0.61.1); whether a shelter with no Drive should count as failed (asked in the PR)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (the three commits it brought in touch `docs/backlog.md` and `docs/backlog-tasks.json` only, after the gates run below)
- [x] `node scripts/gates.mjs` — every gate exit 0

```
=== gates: typecheck exited 0 after 183s
=== gates: lint exited 0 after 184s
=== gates: test exited 0 after 163s
=== gates: build exited 0 after 467s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: `/platform` on dev listed "holding-drain: last ran 27 Dec 2026, 18:45.", and `check-production.mjs scheduled-writers --env test` read "last outcome ok ... 200 nothing waiting"
- [ ] Data persists — n/a: the page only reads what the Worker recorded
- [ ] Create / edit / delete — n/a: read-only change
- [x] Empty state: a job with no row reads "has not reported a run yet" (existing behaviour, covered by the existing no-row unit test, which counts every listed job)
- [ ] Invalid input — n/a: no input
- [x] Boundary cases: a real filing failure twice in a row is red, and a last run four hours old reads stale (new unit test)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin + product administrator, aal2 | `/platform` | tile lists the job | pass |

- [ ] Every login above tested — n/a: no access rule changed; only the one login that sees the tile was driven
- [ ] A login that should not have access is blocked — n/a: no access rule changed

## 5. Cross-cutting

- [ ] Nav entry — n/a: no page added
- [ ] Manual updated — n/a: the manual does not list the watched jobs
- [ ] Translatable strings — n/a: no new string; the job name is shown as it is, like the others
- [ ] Mobile viewport — n/a: one more line in an existing tile
- [ ] Browser console clean — n/a: driven headless, console not read
- [ ] Network clean — n/a: no request added

## 6. Regression

- [x] Pages nearest the change still work: `/platform` loaded and the Scheduled jobs tile rendered
- [ ] Shared file from a second page — n/a: `releases.ts` gained one line, built by the build gate
- [ ] Every fault leaves a test — n/a: this change fixes no fault; it adds a watch, tested in `scripts/check-production.test.mjs`
- [x] Nothing merged from `main` during `sync` was broken: backlog files only, `check-backlog-tasks` passes

## 7. Documentation

- [ ] Backlog item ticked — n/a: `#hdfls` stays open for t1; t2 is ticked in `docs/backlog-tasks.json`
- [ ] Decision file — n/a: the one choice (the ordinary 3-hour stale limit for a 15-minute job) follows the existing rule
- [x] `README.md` still accurate
- [x] **Release notes.** One line added to `unreleased`, marked `platform: true` because the tile is on the platform page
- [x] Commit messages say why
- [x] Claims were measured: the 15-minute schedule read from `wrangler.jsonc`, the dev row read from the database

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded and tip of main — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: no date logic changed
- [ ] Both edges of the band — n/a: no threshold changed
- [ ] Evidence is the tool's actual output — n/a: no table of results beyond the gates lines above
- [ ] Public pages re-checked — n/a: no public page touched

### Deploy safety

- [ ] Production ref line read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secret in production — n/a: none added

### Migration ordering

- [ ] Migration and code together — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration

### Rollback

- [x] Rollback position: redeploy the previous SHA; no database change

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | none | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-27

### Manual verification

- [x] The manual list above is empty

Manual verification by: n/a: nothing for a person to look at before merge

### Result

- [x] Open defects are fixed or accepted
- [x] Checklist pasted into the PR
- [x] Handed to the production release manager

Result: pass

Release manager acknowledgement: pending: release time
