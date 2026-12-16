# Test plan: the mirror's size and free space on the status tile

## Header

| | |
|---|---|
| Feature | The Pi mirror records its size and free space; the tile can say FULL |
| Backlog item | `docs/backlog.md` → #pigrw, task t1 |
| Branch / worktree | `claude/pigrw-mirror-size` @ `C:\Development\Animal_Shelter_pigrw-mirror-size` |
| Dev server | `http://localhost:3013` |
| PR | opened with this plan |
| Tested by / date | Claude, 2026-12-16 |
| Carries a migration? | no |
| Tested at SHA | f5d082efa |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed: `scripts/pi/drive-mirror*.mjs`, `src/lib/status/pi-jobs.ts`, `health-feed.ts`, `health-tiles.tsx`, `en.ts`/`th.ts`
- [x] Cards affected identified: none; the tile is the platform console's, outside the card system's changes
- [x] Out of scope written down: t2 (what comes off the Pi), deploying the Pi

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` all four exit 0

```
=== gates: typecheck exited 0 after 225s
=== gates: lint exited 0 after 317s
=== gates: test exited 0 after 118s
=== gates: build exited 0 after 324s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path: the real `drive-mirror.mjs`, run against a local destination and a stub database, wrote `disk` into `status.json`
- [x] Data persists: samples are kept one per day for 30 days (unit test)
- [ ] Create / edit / delete — n/a: nothing is edited by a user
- [x] Empty state: an old status file with no `disk` reads as before (unit test)
- [x] Invalid input: an unusable `disk` or unmeasurable disk is null, not a crash (unit tests)
- [x] Boundary cases: each percentage edge, the rate bands and under a week of history (unit tests)
- [ ] Every login above tested — n/a: no access rule changes; the page's gate is unchanged
- [ ] A login that should not have access is blocked server-side — n/a: no access rule changes

## 5. Cross-cutting

- [ ] Nav entry — n/a: no new page
- [ ] Manual updated — n/a: the manual does not describe this tile's figures; `docs/pi-hosting.md` is updated
- [x] Translatable strings are in both dictionaries
- [ ] Mobile viewport — n/a: one more paragraph of wrapping text in an existing tile
- [ ] Browser console clean — n/a: server-rendered tile, no client code changed
- [ ] Network clean — n/a: no new request

## 6. Regression

- [x] `check-status-health.mjs` and the status unit tests pass
- [ ] Shared file checked from a second page — n/a: only new dictionary keys under the mirror tile
- [x] Nothing merged from `main` during `sync` was broken (gates run after the sync; only backlog data came in)

## 7. Documentation

- [x] Backlog task t1 ticked on this branch
- [x] Decision file `docs/decisions/2026-12-16-mirror-size-on-the-tile.md`
- [x] `docs/pi-hosting.md` updated; `README.md` needs nothing
- [ ] **Release notes.** — n/a: nothing is visible until the Pi runs the new script, at the next release
- [x] Commit messages say why
- [x] Claims were measured

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour — n/a: ages and spans are differences between instants
- [ ] Boundary assertions both sides — n/a: covered by the unit tests above
- [ ] Evidence is the tool's output — n/a: the only pasted output is the gates block
- [ ] Public pages re-checked — n/a: no public page changed
- [ ] Deploy safety lines — deferred: release manager
- [ ] Migration ordering — n/a: no migration
- [ ] Rollback position: revert the commit; the extra `disk` field is ignored by older code — deferred: release manager

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

- [x] Everything verifiable without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-16

- [ ] The manual list above is empty — n/a: nothing for a person to look at

Manual verification by: n/a: nothing to look at before the Pi is updated; the tile was rendered locally from a fixture status file

- [x] Open defects are fixed or accepted
- [ ] Checklist pasted into the PR — n/a: the file is in the PR
- [ ] Handed to the production release manager — n/a: the PR body says what the release must do

Result: pass

Release manager acknowledgement: pending: at release
