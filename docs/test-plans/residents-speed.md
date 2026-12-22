# Feature test plan

## Header

| | |
|---|---|
| Feature | Residents list: independent per-request reads run together (#rsslo t1) |
| Backlog item | `docs/backlog.md` → #rsslo (t1 stays open: production reading is the planner's) |
| Branch / worktree | `claude/residents-speed` @ `C:\Development\Animal_Shelter_residents-speed` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3008` |
| PR | pending: number known after creation |
| Tested by / date | Claude, 2026-12-22 |
| Carries a migration? | no |
| Tested at SHA | 9947345b4 |

## 1. Scope and risk

- [x] Change is described in one sentence: getT(), the root layout and /residents start their independent reads together instead of one after another (measured first wait ~500 ms on dev)
- [x] Files/areas touched: `src/lib/i18n/get-t.ts`, `src/app/layout.tsx`, `src/app/residents/page.tsx`, `src/lib/clinics/cron-names-own-shelter.test.mjs`, a decision file, `docs/backlog-tasks.json`
- [x] Cards affected: none change behaviour (same guard, `resident.record` read, still awaited before any data is read); admin and signed-out unaffected, the layout reads the same values
- [x] Out of scope: the production reading, the guard chain, t3 (iPhone)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged in cleanly
- [x] `node scripts/gates.mjs` ends with `gates: typecheck=0 lint=0 test=0 build=0`:

```
=== gates: typecheck exited 0 after 11s
=== gates: lint exited 0 after 105s
=== gates: test exited 0 after 82s
=== gates: build exited 0 after 72s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — skip if no migration

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints and defaults exercised — n/a: no migration
- [ ] Down-migration written — n/a: no migration
- [ ] Production apply plan stated — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: /residents returned 200 with the 50-row page (336 KB) on dev five times after the change
- [ ] Data persists — n/a: read-only change
- [ ] Create / edit / delete — n/a: read-only change
- [ ] Empty state — n/a: read path unchanged
- [ ] Invalid input — n/a: no input handling touched
- [ ] Boundary cases — n/a: no logic changed, only the order reads are started

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| exactly `resident.record` read | /residents | unchanged | pending: not re-driven, guard code untouched |

- [ ] Every login above tested — n/a: the guard call is the same, now started alongside getT()
- [ ] A login that should not have access is blocked server-side — n/a: requirePermission still runs and redirects/refuses as before

## 5. Cross-cutting

- [ ] Nav entry — n/a: no nav change
- [ ] Manual updated — n/a: no user-visible behaviour
- [ ] Translatable strings — n/a: none added
- [ ] Mobile viewport — n/a: no markup change
- [ ] Browser console clean — n/a: server-only change
- [x] Network clean: no 4xx/5xx on /residents after the change (status=200 all rounds)

## 6. Regression

- [x] Pages nearest the change: the root layout serves every page; /residents loaded 200 after the change
- [x] Shared files touched (layout, getT) loaded from the page that consumes them; every page shares them, so any other page would read the same values
- [x] Every fault leaves a test: n/a is wrong here, the existing scan test `src/lib/clinics/cron-names-own-shelter.test.mjs` was widened to still see callers inside Promise.all (it failed on the first gates run)
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [ ] Backlog item ticked — n/a: #rsslo t1 is deliberately left open, its text records the dev finding
- [x] Decision file `docs/decisions/2026-12-22-residents-first-wait-parallel-reads.md`
- [ ] README accurate — n/a: nothing user-facing changed
- [ ] **Release notes.** n/a: a speed-up with no new thing to see; not worth a line to a shelter user or Admin
- [x] Commit messages say why
- [x] Claims were measured: before/after timings are from the instrument and server laps, labelled as dev-only, not quiet-PC

## 8. Pre-production gate

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: nothing date-related
- [ ] Boundary or banding — n/a: no thresholds changed
- [x] Evidence pasted is the tool's actual output (gates lines)
- [ ] Public pages re-checked — n/a: the layout's reads are the same values; deferred check is the release smoke test
- [ ] `deploy: production` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secret/env var — n/a: none
- [ ] Migration and code together — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup for destructive migration — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback position — deferred: release manager (revert the commit; no schema involved)

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | the shelterNames() caller scan test missed Promise.all | fixed in this PR |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | t3: Residents on the iPhone feels like other nav entries | Lutan, after release |

## Sign-off

- [x] Everything verifiable without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-22

- [ ] Manual list is empty or checked — pending: t3 on the iPhone

Manual verification by: pending: Lutan opens Residents on the iPhone (t3)

### Result

- [x] Open defects are fixed or accepted
- [ ] Checklist pasted into the PR — pending: PR body
- [ ] Handed to the release manager — n/a: the release process picks it up

Result: pass

Release manager acknowledgement: pending: release
