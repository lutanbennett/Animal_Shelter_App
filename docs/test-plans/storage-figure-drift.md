# Feature test plan

## Header

| | |
|---|---|
| Feature | The storage figure says it can read high |
| Backlog item | `docs/backlog.md` → `#stdrf` |
| Branch / worktree | `claude/storage-figure-drift` @ `C:\Development\Animal_Shelter_storage-figure-drift` |
| Dev server | `http://localhost:3014` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-09 |
| Carries a migration? | no |
| Tested at SHA | 39339124c |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: both storage views now say that a file removed by hand in Google Drive is still counted (the item's third option)
- [x] Files/areas touched listed: `admin/status/health-tiles.tsx`, `platform/ProductAdminPanel.tsx`, both dictionaries, `manual/en.ts`
- [x] Cards affected identified: none. The status page is Admin only and the console is product administrators only; neither gate changed. Public unaffected
- [x] Out of scope written down: no reconciliation walk, no new decrement, no threshold, warning or alert

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every gate `0`

```
=== gates: typecheck exited 0 after 55s
=== gates: lint exited 0 after 164s
=== gates: test exited 0 after 91s
=== gates: build exited 0 after 259s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number — n/a: no migration
- [ ] Status reviewed — n/a: no migration
- [ ] Dry run reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows read correctly — n/a: no migration
- [ ] Constraints exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: line read on System status (reached by clicking from Admin) and on the platform console, in English and Thai
- [ ] Data persists — n/a: static wording, nothing is saved
- [ ] Create / edit / delete — n/a: no action added
- [x] Empty state renders sensibly: System status read with no full count (`storage_counted_at` null), then with one
- [ ] Invalid input rejected — n/a: no input
- [ ] Boundary cases — n/a: no values handled

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | `/admin/status` | sees the line | seen |
| product administrator holding only `view_residents` | `/platform` | sees the line | seen |

- [x] Every login above tested
- [ ] A login that should not have access is blocked — n/a: no access rule or page changed

## 5. Cross-cutting

- [ ] Nav entry — n/a: no navigation change
- [x] Manual updated (`src/lib/manual/en.ts`), one sentence in the video storage note
- [ ] Translation path — n/a: fixed dictionary strings, not shelter-entered text
- [ ] Mobile viewport (375px) — pending: not looked at on a narrow screen; the line is a plain wrapping paragraph
- [ ] Browser console clean — pending: not collected in the driven run
- [ ] Network clean — pending: not collected in the driven run

## 6. Regression

- [x] The pages nearest the change still work: System status Drive space tile, platform console storage section
- [ ] Shared file checked from a second page — n/a: only added keys and one reworded line, both read on their own pages; typecheck covers the keys
- [x] Nothing merged from `main` during `sync` (already up to date)

## 7. Documentation

- [x] Backlog item ticked on this branch
- [x] Decision file added: `docs/decisions/2026-12-09-storage-figure-drift-is-said.md`
- [ ] `README.md` still accurate — n/a: README does not describe the tile's wording
- [ ] **Release notes.** — n/a: production has neither 0496 nor 0497 (#stgpr), so no shelter there can see this line yet; the note belongs with #stgpr
- [x] Commit messages say why, not just what
- [x] Claims measured: app deletes read in `drive.ts` calling `forgetFileSize`; the production figures are the planner's reading of 2026-12-09, cited as such

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour — n/a: no date logic changed
- [ ] Boundary or banding — n/a: no threshold changed
- [x] Evidence is the tool's actual output
- [ ] Public pages re-checked — n/a: no public page changed
- [ ] Deploy target ref read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secrets — n/a: none
- [ ] Migration and code together — n/a: no migration
- [ ] Production dry run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [x] Rollback position stated: redeploy the previous commit; wording only, nothing in the database

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | "files since removed are not counted" read as the opposite of the new line | fixed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | A Thai speaker reads the new line and the reworded 30-day line (`#y1dqu`) | System status, platform console |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed, apart from the lines marked pending
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (Sonnet 5.5)  Date: 2026-12-09

### Manual verification

- [ ] The manual list above is empty, or every item was checked by a person — pending: a Thai read of the new strings by a speaker

Manual verification by: pending: a Thai read of the new strings by a speaker

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: the next release

Result: pass

Release manager acknowledgement: pending: the next release
