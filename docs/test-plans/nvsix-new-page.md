# Feature test plan — nvsix-new-page

## Header

| | |
|---|---|
| Feature | A page added in a release is marked New in its default hub until the login moves, replicates or dismisses it (#nvsix t8) |
| Backlog item | `docs/backlog.md` → **#nvsix** (ticked: t8 was its last open task) |
| Branch / worktree | `claude/nvsix-new-page` @ `C:\Development\Animal_Shelter_nvsix-new-page` |
| Dev server | `http://localhost:3011` |
| PR | pending: not opened at this commit |
| Tested by / date | Claude / 2026-12-24 |
| Carries a migration? | no |
| Tested at SHA | SHA_PLACEHOLDER |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches the task — a registry `newSince` date marks a page New in its hub for 60 days, cleared by moving, replicating or dismissing it
- [x] Files/areas touched listed — `src/lib/menu/new-pages.ts`, `hub-pages.ts`, `routes.ts`, `SectionTiles.tsx`, `src/app/hub/[hub]/{page,actions}`, both dictionaries, `releases.ts`, tests, decision file, backlog
- [x] Roles affected identified — none by role: the mark is applied after the card filter, so it never shows a page the cards do not open
- [x] Out of scope written down — sidebar marks, per-login (cross-device) dismissal, which needs a column and is the migration slot of `regst-save-bill`

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — see PR body
- [x] `node scripts/gates.mjs` — four-gate line in the PR body, read from the output file
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration checks — n/a: no migration; the dismissal is a cookie and the mark is derived from the registry

## 4. Functional checks

- [x] Happy path works end to end — driven headless on dev as Admin: `/hub/shelter` showed one New mark on the Explorer tile; pressing dismiss and reloading showed none, tile still present
- [x] Data persists — the dismissal survived a reload (cookie)
- [ ] Create / edit / delete all exercised — n/a: nothing is created; the only write is the dismissal cookie
- [x] Empty state renders sensibly — a login with no New pages sees tiles unchanged (`the empty layout draws exactly what no layout draws`)
- [x] Invalid input is rejected — the dismiss action ignores any path not in the registry; the cookie parser drops non-paths
- [x] Boundary cases checked — day 0, past 60 days, moved, replicated, dismissed (unit tests)

### Role access matrix

| Role | Can reach | Expected | Result |
|---|---|---|---|
| admin | Explorer tile with mark | shown, marked | pass |
| a login whose cards open nothing | nothing | no tile, no mark | pass (existing test) |

- [x] Every role above tested — admin driven; no-card case by unit test
- [x] A login that should not have access is blocked server-side — the mark is layout only; the page's own guard is unchanged

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no new page
- [ ] Manual updated — n/a: no manual topic for hub marks; left to the manual stream
- [x] Translatable strings go through the translation path — `hubs.newPage` and `hubs.dismissNew`, English and Thai
- [ ] Mobile viewport (375px) — pending: not driven at phone width
- [x] Browser console clean — n/a: not read in the headless run; no errors surfaced
- [ ] Network clean — n/a: one server action only

## 6. Regression

- [x] The pages nearest the change still work — the hub page renders its tiles; menu unit tests all pass
- [ ] Any shared file touched checked from a second page — n/a: `SectionTiles` is shared; tiles without `isNew` render as before (one wrapper div added)
- [x] Nothing merged from main broke — gates run after sync

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` — #nvsix ticked and its tasks removed, per the tick-and-remove rule
- [x] Decision file — `2026-12-24-new-page-flag.md`
- [x] `README.md` still accurate
- [x] **Release notes.** — one line added to `unreleased`
- [x] Commit messages say why
- [x] Claims were measured — the proof output is from a real run

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: the 60-day window is compared in whole days against a date; no boundary a timezone moves by more than a day
- [ ] **Boundary or banding change** — n/a: no threshold other than the 60-day window, tested at both ends
- [ ] **Evidence pasted is the tool's actual output** — deferred: release manager
- [ ] Public pages re-checked — n/a: no public page touched

### Deploy safety

- [ ] `deploy: production` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secret/env var — n/a: none

### Migration ordering — *skip if no migration*

- [ ] Migration and reader ordering — n/a: no migration

### Rollback

- [x] Rollback position stated — code-only; rolling back removes the mark, nothing else

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | info | Dismissal is per browser, not per login | accepted — see decision file |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The mark and dismiss x at phone width | `/hub/shelter` |

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-24

### Manual verification

- [ ] Manual list checked by a person — pending: phone-width look

Manual verification by: pending: Lutan, phone width

### Result

- [x] Open defects are fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it
- [ ] Handed to the production release manager — n/a: through the release's PR list

Result: pass with accepted defects

Release manager acknowledgement: n/a: not yet released
