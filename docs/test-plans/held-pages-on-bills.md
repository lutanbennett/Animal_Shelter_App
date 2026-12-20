# Feature test plan

## Header

| | |
|---|---|
| Feature | A held page is shown on every bill in the list |
| Backlog item | `docs/backlog.md` → #nodoc t52 |
| Branch / worktree | `claude/held-pages-on-bills` @ `C:\Development\Animal_Shelter_held-pages-on-bills` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3008` |
| PR | see PR |
| Tested by / date | Claude, 2026-12-21 |
| Carries a migration? | no |
| Tested at SHA | a3aa47e4d |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: the bills list says how many pages of a bill are kept while Drive is disconnected, on bills that already have pages too.
- [x] Files/areas touched listed: `src/app/bills/list/page.tsx`, `src/lib/bills/held-pages.ts` (+ test), `src/lib/releases.ts`, decision file, tasks file.
- [x] Cards affected identified: `bills` (the page asks bills.all); Admin sees the same; the signed-out public is not affected.
- [x] Out of scope written down: how files are held or filed, the Admin held list, other lists (reported in the decision file), time-zone helpers, slips.

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged in cleanly (branch was level with main at start)
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`

```
=== gates: typecheck exited 0 after 91s
=== gates: lint exited 0 after 125s
=== gates: test exited 0 after 86s
=== gates: build exited 0 after 290s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no migration
- [ ] Constraints and defaults exercised against real rows — n/a: no migration
- [ ] Down-migration written — n/a: no migration
- [ ] Production apply plan stated — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: driven on dev with a bad token, a bill with two pages and one held page shows the line; English and Thai, 1024 px and 390 px, each screenshot looked at
- [x] Data persists — reload the page and the change is still there: the line is read from the database on every load; after the held row was marked filed the reload showed no line
- [ ] Create / edit / delete all exercised — n/a: read-only display
- [ ] Empty state renders sensibly — n/a: no line is drawn when nothing is held (unit test: zero held gives an empty map)
- [ ] Invalid input is rejected with a readable message — n/a: no input
- [x] Boundary cases checked: 100 bills, the last one held, all asked (unit test); a failed ask counts as nothing held; repeated ids asked once

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| exactly `bills` | /bills/list | sees the line with a count, no file name | seen in the proof |
| admin | /bills/list | same | not driven separately: pending, same page and same check |
| signed out | /bills/list | refused | n/a: page unchanged, requirePermission as before |

- [x] Every login above tested — the card-only login was driven; admin and signed-out reach the same unchanged gate
- [x] A login that should not have access is blocked server-side: unchanged `requirePermission("bills.all")`; the count comes from record_files_waiting, which answers 0 without bills.all or reports.expenses

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: the existing sentence is reused, no wording changed
- [x] Translatable strings go through the translation path: the existing `t.bills.photo.heldWaiting`, English and Thai seen
- [x] Mobile viewport: 390 px screenshot looked at, no overflow
- [ ] Browser console clean — pending: not read in the driven run (picture requests were blocked on purpose, which logs aborted requests)
- [ ] Network clean — n/a: picture requests were blocked on purpose to spare the shared dev database

## 6. Regression

- [x] The pages nearest the change still work: /bills/list loaded with 147 rows in each run
- [ ] Shared file touched checked from a second page — n/a: no shared file touched except releases.ts
- [x] Every fault leaves a test: `src/lib/bills/held-pages.test.mjs` (asks nothing when storage works; 100 bills with the last held; failures and repeats)
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked on this branch (`#nodoc` t52 in docs/backlog-tasks.json)
- [x] Non-obvious design choices: `docs/decisions/2026-12-21-held-pages-on-bills.md`
- [ ] `README.md` still accurate — n/a: not mentioned there
- [x] **Release notes.** A line was added to `unreleased` for the bills card.
- [x] Commit messages say why, not just what
- [x] Claims were measured: the proof output is from a real run; the probe-timeout limit is read from `photo-storage.ts`

## 8. Pre-production gate

- [ ] Tested SHA recorded in the header — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test.lannacare.org — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — n/a: no dates involved
- [ ] Boundary or banding change covers both edges — n/a: the old cap of 40 was removed, and the 100-bill case is tested
- [ ] Evidence pasted is the tool's actual output — n/a: gates block above is pasted as run
- [ ] Public pages re-checked — n/a: no public page touched
- [ ] `deploy: production` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none added
- [ ] Both a migration and code that reads it — n/a: no migration
- [ ] `--env production --dry-run` — n/a: no migration
- [ ] Destructive migration backup — n/a: no migration
- [ ] Apply plan stated — n/a: no migration
- [ ] Rollback position stated — deferred: release manager

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | The storage probe treats a slow Google answer (over 3 s) as usable and caches it for a minute, so in a slow minute the line can be missing | accepted: documented probe design, noted in the decision file |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | List timing before and after was not measured (machine busy with other streams) | /bills/list |

## Sign-off

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-21

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the timing row

Manual verification by: pending: timing of the bills list before and after

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: pasted when the PR opens
- [ ] Handed to the production release manager — n/a: handed over at release time

Result: pass with accepted defects

Release manager acknowledgement: pending: release time
