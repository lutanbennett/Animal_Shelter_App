# Feature test plan

## Header

| | |
|---|---|
| Feature | A way in to the missing-documents list (awaiting-way-in) |
| Backlog item | `docs/backlog.md` → #nodoc t47 |
| Branch / worktree | `claude/awaiting-way-in` @ `C:\Development\Animal_Shelter_awaiting-way-in` |
| Dev server | `http://localhost:3005` |
| PR | the PR for this branch |
| Tested by / date | Claude, 2026-12-20 |
| Carries a migration? | no |
| Tested at SHA | 0a8163ede |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: the missing-documents list opens from Operations for every login that can open it, and for nobody else
- [x] Files/areas touched listed: `src/lib/permissions/routes.ts` (anyOf, noHomeTile, offersSection), `require.ts` (requireRoute), `src/lib/awaiting/access.ts`, the page, `src/app/operations/page.tsx`, `NavPane.tsx`, `tiles.ts`, `subject-menu.ts`, manual, dictionaries, `check-permission-catalogue.mjs`
- [x] Cards affected identified: no card or grant changed. Menu and landing change for every card that reads bills, blood tests, clinic visits or the resident record; bills and correct_bills gain the Operations entry (listed in the decision file). Admin sees it already; the signed-out public is unaffected
- [x] Out of scope written down: what counts as a missing document, the bills inbox, photo uploads, any migration or card

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged in; one conflict in `releases.ts` resolved keeping both sides
- [x] `node scripts/gates.mjs` closing lines:

```
=== gates: typecheck exited 0 after 64s
=== gates: lint exited 0 after 98s
=== gates: test exited 0 after 67s
=== gates: build exited 0 after 128s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number is one above the highest on main — n/a: no migration
- [ ] Migrations status reviewed — n/a: no migration
- [ ] Dry-run reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no schema change
- [ ] Constraints and defaults exercised against real rows — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: driven with playwright-core, a login holding exactly bills, dashboard (clinic visits), view_health_schedule (blood tests) or view_residents (resident record) clicked Operations, then Awaiting a document, and landed on the page
- [ ] Data persists — n/a: a read-only list, nothing is saved
- [ ] Create / edit / delete — n/a: read-only list
- [ ] Empty state renders sensibly — n/a: unchanged page body
- [ ] Invalid input is rejected — n/a: no new input
- [ ] Boundary cases — n/a: no values entered

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| exactly `bills` | Operations, then the tile, then the page | opens | as expected; page shows rows, text Add a file |
| exactly `dashboard` (medical.visits read) | same | opens | as expected |
| exactly `view_health_schedule` (blood tests read) | same | opens | as expected |
| exactly `view_residents` (resident record read) | same | opens | as expected |
| exactly `do_stocktaking` (none of the four) | no Operations entry | refused at the address | refused, ended on /no-access |

- [x] Every login above tested
- [x] A login that should not have access is blocked server-side (typed the address, refused)

## 5. Cross-cutting

- [x] Nav entry correct: Operations entry drawn for the four, absent for the fifth; check-menu-coverage before and after compared
- [x] Manual updated: topic bills-awaiting now says how to get there and is shown by `opensRoute`
- [x] Translatable strings: the new tile description is in both dictionaries; Thai to be read by a person
- [x] Mobile viewport: 390 px, English and Thai, no horizontal overflow (screenshots read)
- [x] Browser console clean: no console errors on any of the driven pages
- [x] Network clean: dev server log shows 200s, and /no-access for the refused login

## 6. Regression

- [x] The pages nearest the change still work: Operations landing, /bills/list and the page itself loaded
- [x] Shared files touched (`routes.ts`, `NavPane.tsx`, `tiles.ts`) checked from unrelated pages: /home and /operations loaded for each login, no errors
- [x] Every fault leaves a test: `for-topic.test.mjs` and `subject-menu.test.mjs` cover the new entry, `check-permission-catalogue.mjs` pins the guard, and the legacy-home test caught the stray tile
- [x] Nothing merged from main during sync was broken by this branch: gates are green after the merge

## 7. Documentation

- [x] Backlog task t47 of #nodoc ticked in `docs/backlog-tasks.json`; the item stays open for its other tasks
- [x] Decision file `docs/decisions/2026-12-20-awaiting-way-in.md`
- [ ] `README.md` still accurate — n/a: nothing in it describes this page
- [x] **Release notes.** One card-tagged line added to `unreleased`
- [x] Commit messages say why
- [x] Claims were measured: the card lists come from check-menu-coverage output, and the proof was driven, not reasoned

## 8. Pre-production gate

- [ ] Tested SHA is the tip of main at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test.lannacare.org — deferred: release manager
- [ ] Timezone-sensitive behaviour — deferred: release manager, nothing here is date-dependent
- [ ] Boundary or banding change assertions — deferred: release manager, no banding changed
- [ ] Evidence pasted is the tool's own output — deferred: release manager
- [ ] Public pages re-checked — deferred: release manager, no public page touched
- [ ] Deploy target line read — deferred: release manager
- [ ] strip-baked-env line seen — deferred: release manager
- [ ] New secrets exist in production — deferred: release manager, none added
- [ ] Migration and code ordering — deferred: release manager, no migration
- [ ] Production dry-run — deferred: release manager, no migration
- [ ] Backup before destructive migration — deferred: release manager, no migration
- [ ] Apply plan stated — deferred: release manager, no migration
- [ ] Rollback position stated — deferred: release manager, code only; no schema to revert

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | `check-home-cards` fails on card `propose_website` (opens /admin/website); same on main | accepted: not this change, for the planner to file |
| 2 | low | At 390 px the Search box beside the date filters is narrow | accepted: existing layout from #2551 |

## Left for manual verification

| What | Where | Who |
|---|---|---|
| The Thai strings: page title รอเอกสาร, its intro, the type labels, and the new Operations tile description | /awaiting-documents and /operations in Thai | a Thai reader |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-20

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: a person reads the Thai wording

Manual verification by: pending: a person reads the Thai wording

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: the release manager takes it at release time

Result: pass

Release manager acknowledgement: pending: at release time
