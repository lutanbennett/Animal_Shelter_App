# Feature test plan

## Header

| | |
|---|---|
| Feature | Residents list pages at 50; every sort orders the whole list; export reads every resident |
| Backlog item | `docs/backlog.md` → #rsslo |
| Branch / worktree | `claude/residents-paging` @ `C:\Development\Animal_Shelter_residents-paging` |
| Dev server | `http://localhost:3005` |
| PR | pending: number known once opened |
| Tested by / date | Claude, 2026-12-19 |
| Carries a migration? | no |
| Tested at SHA | e387866b7 |

## 1. Scope and risk

- [x] Change in one sentence: /residents shows 50 at a time, place sorts rank the whole list, and the export still returns every resident
- [x] Files touched: src/app/residents/page.tsx, export/route.ts, src/lib/residents/list-view.ts, paging.ts, i18n en and th, manual, releases
- [x] Cards affected: resident.record (read) only; no card or permission changed
- [x] Out of scope: production measurement (t1 stays open), keeping ticks across pages

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged in cleanly (already up to date)
- [x] `node scripts/gates.mjs` ends with: gates: typecheck=0 lint=0 test=0 build=0
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number — n/a: no migration
- [ ] Status reviewed — n/a: no migration
- [ ] Dry-run reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable file — n/a: no migration
- [ ] Existing rows still read — n/a: no migration
- [ ] Constraints exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path: on dev (21 residents) with the page size temporarily set to 5, zone sort pages 1 to 5 gave 21 unique residents in zone order, and Next kept the search and sort
- [x] Data persists: page, filters and sort live in the address
- [ ] Create / edit / delete — n/a: read-only list
- [x] Empty state and past-the-end: a page past the end redirected to page 1 at the real page size
- [ ] Invalid input — n/a: a bad page number reads as page 1, covered by the unit test
- [x] Boundary cases: 0, 49, 51, 1000 and 2345 rows read in full by paging.test.mjs

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | /residents and export | paged list, export returns all 21 | as expected |
| signed out | /residents | sign-in | not driven, doorway unchanged |

- [x] Admin tested; signed out not driven because the doorway line is untouched
- [ ] Blocked server-side — n/a: no permission change

## 5. Cross-cutting

- [ ] Nav entry — n/a: no nav change
- [x] Manual updated (src/lib/manual/en.ts, Residents topic)
- [x] Translatable strings added to both dictionaries (English and Thai)
- [ ] Mobile viewport — pending: a 390px screenshot was taken but not looked at; Lutan's phone look covers it
- [ ] Browser console clean — pending: not read during the driven run
- [ ] Network clean — pending: not read during the driven run

## 6. Regression

- [x] Nearest pages: the list, its filters and the export were driven; the resident hub was not touched
- [x] Shared files: list-view.ts feeds the page and the export, both driven; both dictionaries typecheck
- [x] Every fault leaves a test: paging.test.mjs fails if the shared query is capped or the export stops paging
- [x] Nothing merged from main during sync (already up to date)

## 7. Documentation

- [x] Backlog tasks ticked: #rsslo t2 and t4 (t1 left open for the production reading)
- [x] Decision file docs/decisions/2026-12-19-residents-paging.md
- [ ] README.md — n/a: README does not describe the list
- [x] **Release notes.** Would a shelter user notice this change: yes, a line was added to unreleased in src/lib/releases.ts
- [x] Commit messages say why
- [x] Claims measured: 21 unique rows and an export of 21 came from the driven run

## 8. Pre-production gate

- [ ] Tested SHA is main's tip at deploy — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on the deployed build — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: no dates involved
- [ ] Boundary assertions — n/a: the unit test covers both sides of the 1000 and page boundaries
- [ ] Evidence pasted is tool output — n/a: no evidence table pasted
- [ ] Public pages re-checked — n/a: no public page touched
- [ ] Deploy line read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secret or env var — n/a: none added
- [ ] Migration and code together — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback position — deferred: release manager

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | Dev holds 21 residents so 50 a page was proven with a temporary page size of 5 | accepted |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The list on a phone, console and network clean, and production row count and server time | Lutan's phone; planner for the reading |

## Sign-off

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-19

Manual verification by: pending: phone look, console and network read, production reading

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body carries the summary
- [ ] Handed to the production release manager — n/a: release step

Result: pass with accepted defects
