# Feature test plan

## Header

| | |
|---|---|
| Feature | The Pi's build gets a 3072 MB Node heap from `deploy-pi.sh` |
| Backlog item | `docs/backlog.md` → `#pimem` t5 (stays open until the Pi proof) |
| Branch / worktree | `claude/pimem-memory` @ `C:\Development\Animal_Shelter_pimem-memory` |
| Dev server | not started: no page changed |
| PR | not opened yet |
| Tested by / date | Claude, 2027-01-02 |
| Carries a migration? | no |
| Tested at SHA | 976ead332 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: the deploy script adds `--max-old-space-size=3072` to the build's `NODE_OPTIONS`, keeping what was given
- [x] Files/areas touched listed: `scripts/pi/deploy-pi.sh`, `scripts/pi/build-lib.sh`, `scripts/pi/build-lib.test.mjs`, `docs/`
- [x] Cards affected identified: none; no page, admin or public behaviour changes
- [x] Anything explicitly **out of scope** written down: `#pimem` t4 (Mac mini), the Pi proof, removing section 1a of `docs/release-handover.md`

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` passed: lint and test ran and exited 0; the script itself skipped typecheck and build because no changed path is TypeScript or read by `next build`

```
=== gates: typecheck SKIPPED — no changed path is TypeScript (--all forces it)
=== gates: lint — npm run lint
=== gates: lint exited 0 after 172s
=== gates: test — npm test
=== gates: test exited 0 after 145s
=== gates: build SKIPPED — no changed path is read by next build (only documents, CI config or top-level scripts changed) (--all forces it)
gates: typecheck=skipped lint=0 test=0 build=skipped
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `--status` reviewed before applying — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints and defaults exercised — n/a: no migration
- [ ] Down-migration written — n/a: no migration
- [ ] Production apply plan stated — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: on this PC, the script's real build line hands the heap setting to a stand-in `npm`, with and without the `nice` prefix
- [ ] Data persists — n/a: no data
- [ ] Create / edit / delete — n/a: no records
- [ ] Empty state — n/a: no page
- [ ] Invalid input — n/a: no input
- [x] Boundary cases checked: no `NODE_OPTIONS`, other options given, a heap size given in either spelling

### Role access matrix

No access is involved.

- [ ] Every login above tested — n/a: a deploy script, no page or action
- [ ] Blocked server-side — n/a: no access change

## 5. Cross-cutting

- [ ] Nav entry — n/a: no page
- [ ] Manual updated — n/a: nothing a user sees
- [ ] Translatable strings — n/a: none
- [ ] Mobile viewport — n/a: no page
- [ ] Browser console — n/a: no page
- [ ] Network — n/a: no page

## 6. Regression

- [x] The nearest things still work: the existing `build-lib.sh` tests pass, and `bash -n` parses both scripts
- [x] Shared file touched (`build-lib.sh`) checked: its other functions' tests pass
- [x] **Every fault leaves a test.** `scripts/pi/build-lib.test.mjs`, three new tests
- [x] Nothing merged from `main` during `sync` was broken: already up to date

## 7. Documentation

- [ ] Backlog item ticked — n/a: t5 stays open until a cold build on the Pi passes; its note is updated in `docs/backlog-tasks.json`
- [x] Non-obvious design choices added: `docs/decisions/2027-01-02-pi-build-heap-cap.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: a deploy script only; no user or Admin sees anything change
- [x] Commit messages say why, not just what
- [x] Claims were measured, not reasoned: the heap failure and the 3072 figure come from `docs/releases/2027-01-01-0-65-0.md`; the cold build with the script is stated as not proven

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: none
- [ ] Boundary or banding assertions — n/a: no band or threshold changes
- [ ] Evidence is the tool's actual output — n/a: no pasted measurement beyond the gates
- [ ] Public pages re-checked — n/a: no page changed

### Deploy safety

- [ ] Production project line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secret or env var — n/a: none

### Migration ordering — *skip if no migration*

- [ ] Migration and reading code together — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup before destructive migration — n/a: no migration
- [ ] Apply plan — n/a: no migration

### Rollback

- [x] Rollback position stated: revert the commit; the build then runs as before and the typed prefix in section 1a still works. Nothing served or stored depends on it

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | A build with an empty `.next/cache` passes with no prefix typed (the planner's) | the Pi |

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2027-01-02

### Manual verification

- [ ] The manual list is empty or checked by a person — pending: the cold build on the Pi

Manual verification by: pending: a cold build on the Pi with no prefix typed, by the planner

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: the PR is not open yet
- [ ] Handed to the production release manager — pending: the planner relays it

Result: pass

Release manager acknowledgement: pending: release manager
