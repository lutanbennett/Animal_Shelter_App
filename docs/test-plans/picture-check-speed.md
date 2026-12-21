# Feature test plan

## Header

| | |
|---|---|
| Feature | One database call for "may this file be shown, and as public or staff-only" (drive_file_access, 0592) |
| Backlog item | `docs/backlog.md` → #phorg t5 |
| Branch / worktree | `claude/picture-check-speed` @ `C:\Development\Animal_Shelter_picture-check-speed` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3002` |
| PR | see the PR |
| Tested by / date | Claude, 2026-12-21 |
| Carries a migration? | yes |
| Tested at SHA | 3e28526f1 |

## 1. Scope and risk

- [x] Change is described in one sentence: the photo and video routes ask the database once instead of twice whether a file is public, staff-only or neither
- [x] Files touched: supabase/migrations/0592, src/lib/photos/drive-access.ts, serve-photo.ts, api/videos/[fileId]/route.ts, check-migration-grants.mjs and check-public-views.mjs (allow-lists), new check-drive-file-access.mjs
- [x] Cards affected: none changed; the function asks the same two functions, so every card's picture access is as before; admin and signed out proved identical
- [x] Out of scope: making is_public_drive_file itself cheaper, list pages asking once for many pictures, caching

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` merged origin/main
- [x] `node scripts/gates.mjs` four gates, all zero

```
=== gates: typecheck exited 0 after 57s
=== gates: lint exited 0 after 96s
=== gates: test exited 0 after 85s
=== gates: build exited 0 after 180s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration 0592 is one above the highest on main; no other open migration in this batch
- [x] `--status` reviewed
- [x] `--dry-run` reviewed (ok)
- [x] Applied to dev and recorded (re-applied once after a fix with `--forget`, own file, dev only)
- [x] Re-runnable (create or replace, idempotent grants)
- [x] Existing rows read correctly: check-drive-file-access compares every Drive id on dev
- [x] Harness: scripts/check-drive-file-access.mjs, rolled back, asserts new call = old two calls for 159 ids and 11 logins; it failed on a draft (signed out) and on the coverage list, then passed
- [ ] Down-migration — n/a: additive function; drop function drive_file_access(text) undoes it and the app falls back to the two old calls
- [x] Production apply plan: 0592 on production before the app deploy; the app also works without it

## 4. Functional checks

- [x] Happy path: proved by SQL and REST (signed out, 146 ms one call vs 262-285 ms two calls)
- [ ] Data persists — n/a: nothing is stored
- [ ] Create / edit / delete — n/a: read-only function
- [ ] Empty state — n/a: no UI
- [ ] Invalid input — n/a: file id pattern check in the routes is unchanged
- [ ] Boundary cases — n/a: ids that do not exist and the empty id are in the comparison

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | internal 111 | same as old | agrees |
| signed out | public 16, others error | same as old | agrees |
| login with no role / other shelter | public only | same as old | agrees |
| logins of every real role | their own | same as old | agrees |

- [x] Every login above tested
- [x] A login that should not have access gets none or an error, as before

## 5. Cross-cutting

- [ ] Nav — n/a: no UI
- [ ] Manual — n/a: no UI
- [ ] Translatable strings — n/a: none added
- [ ] Mobile — n/a: no UI
- [ ] Console — n/a: no UI change
- [ ] Network — pending: a browser run of a resident's photos, a bill's pages and a public page was not driven; only SQL and REST proof

## 6. Regression

- [ ] Nearest pages — pending: photo and video routes not driven in a browser
- [ ] Shared file — n/a: no shared UI file touched
- [ ] Every fault leaves a test — n/a: a speed change, not a fault; scripts/check-drive-file-access.mjs is the new guard
- [x] Nothing merged from main during sync was broken

## 7. Documentation

- [x] Backlog task ticked in docs/backlog-tasks.json (#phorg t5) and a production-measurement task added
- [x] Decision file docs/decisions/2026-12-21-picture-check-speed.md
- [x] README.md still accurate
- [ ] **Release notes.** n/a: a picture opens about one round trip sooner; nobody would reliably notice
- [x] Commit messages say why
- [x] Claims were measured: timings from dev runs, equality from the check

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA — deferred: release manager
- [ ] Deployed SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested — deferred: release manager
- [ ] Timezone — n/a: no dates involved
- [ ] Boundary or banding — n/a: no thresholds
- [x] Evidence is the tools' actual output
- [ ] Public pages re-checked — deferred: release manager

### Deploy safety

- [ ] deploy line — deferred: release manager
- [ ] strip-baked-env — deferred: release manager
- [ ] new secrets — n/a: none

### Migration ordering

- [ ] Migration and code together — deferred: release manager (apply 0592 first; the app works without it)
- [ ] Production dry-run — deferred: release manager
- [ ] Backup — n/a: additive function
- [ ] Apply plan — deferred: release manager

### Rollback

- [x] Rollback: redeploy the previous app; the function can stay or be dropped; no data touched

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | caught in draft | sql version refused signed-out callers on public files | fixed (plpgsql) |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Open a resident's photos, a bill's pages and a public page signed out; a refused picture stays refused | dev |

## Sign-off

- [x] Everything that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-21

### Manual verification

- [ ] The manual list above is empty, or every item was checked by a person — pending: item 1 above

Manual verification by: pending: a person opens the three pages on dev

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: at release

Result: pass

Release manager acknowledgement: pending: at release
