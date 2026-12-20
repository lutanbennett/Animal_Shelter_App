# Feature test plan

## Header

| | |
|---|---|
| Feature | List fixes: phone ticking settled, add-file buttons on the missing-documents list followed and fixed, old bill link, narrow search box |
| Backlog item | `docs/backlog.md` → #rsslo t5, #nodoc t50, #nodoc t51 (tasks ticked in `docs/backlog-tasks.json`) |
| Branch / worktree | `claude/list-fixes` @ `C:\Development\Animal_Shelter_list-fixes` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3005` |
| PR | see the PR this file is in |
| Tested by / date | Claude, 2026-12-20 |
| Carries a migration? | no |
| Tested at SHA | d68f88831 |

## 1. Scope and risk

- [x] Change is described in one sentence: the add-file buttons lead to the place that takes the file (old bills included), the Search box is full width on a phone, and the tick box has a larger tap area; phone ticking was the test, not the app
- [x] Files touched: `src/lib/awaiting/access.ts`, `src/app/bills/list/page.tsx`, `src/components/BloodTestList.tsx`, `src/components/AwaitingFilters.tsx`, `src/app/residents/ResidentsTable.tsx`, release note, decision file, tasks
- [x] Cards affected: `correct_bills` (bill button), `medical_records` (blood test and visit buttons), `residents` (photo button); admin and signed-out unchanged
- [x] Out of scope: how the Residents list pages or sorts, what counts as missing, the bills inbox, Expenses; no migration

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly ("Already up to date")
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`, all `0`:

```
=== gates: typecheck exited 0 after 14s
=== gates: lint exited 0 after 94s
=== gates: test exited 0 after 69s
=== gates: build exited 0 after 146s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no migration
- [ ] Constraints and defaults exercised against real rows — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: each of the four add-file buttons pressed as a login holding exactly its card, and the page it opens shows the record and the file control
- [x] Data persists — the pages only read: reloading the target pages shows the same record (read back once per type)
- [ ] Create / edit / delete all exercised — n/a: nothing is created, edited or deleted by this change
- [ ] Empty state renders sensibly — n/a: unchanged; the Thai empty list was seen in the 390 px screenshot
- [ ] Invalid input is rejected with a readable message — n/a: a malformed `?bill=` is ignored by a uuid check, no form added
- [x] Boundary cases checked: a bill not among those listed is shown first with `?bill=` (proved with a search matching nothing: absent without, present with)

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | Awaiting list, Residents list | all rows, boxes from 768 px | ok |
| exactly `correct_bills` | list, then `/bills/list?bill=<id>` | bill in view with Add a photo or PDF | ok |
| exactly `medical_records` + `view_residents` | list, then `/residents/<id>/blood-tests#blood-test-<id>` | that test in view, Attach files | ok |
| exactly `medical_records` | list, then the visit | file control on the visit | ok |
| exactly `residents` | list, then `/residents/<id>/photos` | upload area | ok |
| signed out | n/a | sent to sign-in by the existing guards, not changed here | not re-run |

- [x] Every login above tested (signed out not re-run, guards unchanged)
- [ ] A login that should not have access is blocked server-side — n/a: no guard changed; the bill button now also asks `bills.all`, the activity its target page asks

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: no new screen or step
- [ ] Translatable strings — n/a: no new text
- [x] Mobile viewport — 390 px: Search box 358 px wide in English and Thai, no sideways scroll (scrollWidth 390); screenshot read beside the 1024 px one
- [x] Browser console clean — read in every driven run, no errors
- [x] Network clean — no failed requests seen in driven runs (one dev database statement timeout under load was seen once and cleared on retry)

## 6. Regression

- [x] Pages nearest the change still work: `/residents` (tick, untick, select all, Export with two ticked ids), `/bills/list`, `/awaiting-documents`
- [x] Shared file touched (`ResidentsTable.tsx`, `BloodTestList.tsx`) checked from a loaded page, not by reading
- [x] Every fault leaves a test: `src/lib/awaiting/access.test.mjs` fails without the new links
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Tasks ticked in `docs/backlog-tasks.json` (#rsslo t5, #nodoc t50, t51); no item line changed
- [x] Decision file `docs/decisions/2026-12-20-list-fixes.md`
- [ ] `README.md` still accurate — n/a: nothing it describes changed
- [x] **Release notes.** A line was added to `unreleased` for the buttons, the old bill and the search box
- [x] Commit messages say why
- [x] Claims were measured: 21 boxes in the page and 0 visible at 390 px, 21 visible at 800 px; search 65 px before, 358 px after

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — n/a: no date logic changed
- [ ] Boundary or banding change covers both edges — n/a: no threshold changed
- [ ] Evidence pasted into this plan is the tool's actual output, unedited — n/a: the gates block above is pasted as printed
- [ ] Public pages re-checked — n/a: no public page touched

### Deploy safety

- [ ] `deploy: production → Supabase project` line read — deferred: release manager
- [ ] `strip-baked-env` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none added

### Migration ordering — *skip if no migration*

- [ ] Does this PR contain both a migration and code that reads it? — n/a: no migration
- [ ] `--env production --dry-run` clean — n/a: no migration
- [ ] Destructive migration backup — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [ ] Rollback position stated — deferred: release manager (a plain rebuild reverts it; no schema involved)

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | Blood test and photo buttons landed on the resident overview, a tap short of the place that takes the file | fixed |
| 2 | low | An old bill's link could land on a page without that bill | fixed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-20

### Manual verification

- [x] The manual list above is empty — n/a: nothing needs a person to look; the screenshots were read by Claude

Manual verification by: n/a: no manual list, the pages were driven and screenshots read

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: handed over at release time

Result: pass
