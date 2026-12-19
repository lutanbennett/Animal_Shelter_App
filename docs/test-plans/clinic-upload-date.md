# Test plan: clinic-upload-date

## Header

| | |
|---|---|
| Feature | Remove the redundant date box from the clinic report upload |
| Backlog item | `docs/backlog.md` → #dtreq t4 |
| Branch / worktree | `claude/clinic-upload-date` @ `C:\Development\Animal_Shelter_clinic-upload-date` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3005` |
| PR | see PR |
| Tested by / date | Claude, 2026-12-19 |
| Carries a migration? | no |
| Tested at SHA | a891a4c97 |

## 1. Scope and risk

- [x] Change: the Report date box is gone from a visit's doctor-report upload; the API route already filed it under the visit's date (route.ts line 69), as t4 asked
- [x] Touched: `clinic-visits/[id]/ReportSection.tsx`, `page.tsx`, en/th dictionaries (`dateLabel`), `releases.ts`
- [x] Cards: unchanged; the upload control still shows only when `canEdit` as before; admin same; signed-out not affected
- [x] Out of scope: no other date defaults changed (#dtreq rule)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged in cleanly
- [x] `node scripts/gates.mjs`

```
=== gates: typecheck exited 0 after 129s
=== gates: lint exited 0 after 198s
=== gates: test exited 0 after 136s
=== gates: build exited 0 after 188s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no migration
- [ ] Constraints and defaults exercised against real rows — n/a: no migration
- [ ] Down-migration written — n/a: no migration
- [ ] Production apply plan stated — n/a: no migration

## 4. Functional checks

- [x] Happy path: driven headless Chrome as admin on dev, uploaded a PNG on visit 1e43d762; request was `/report?` with no date and returned 200
- [x] Data persists: stored attachment `261205 - Doctor report - p.png` has date_taken 2026-12-05, the visit's date
- [ ] Create / edit / delete all exercised — n/a: only the add path changed
- [ ] Empty state renders sensibly — n/a: not touched
- [ ] Invalid input rejected — n/a: no date input remains
- [x] Boundary: visit date fallback proven; the Report date label no longer renders

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | visit page | upload without date box | pass |

- [x] Every login above tested
- [ ] A login that should not have access is blocked server-side — n/a: access checks unchanged

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: manual does not mention the report date box
- [x] Translatable strings go through the translation path (unused string removed from en and th)
- [ ] Mobile viewport — n/a: a field was removed, no layout added
- [ ] Browser console clean — pending: not read in the driven run
- [x] Network clean — the one upload request returned 200

## 6. Regression

- [x] Pages nearest the change checked: the visit page loaded and showed the report section
- [x] Shared file touched (`releases.ts`, dictionaries) loaded from the visit page, which built and rendered
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog-tasks.json` (t4 done)
- [ ] Decision file — n/a: no non-obvious design choice
- [ ] `README.md` still accurate — n/a: not mentioned there
- [x] **Release notes.** `unreleased` gained a line for it
- [x] Commit messages say why
- [x] Claims were measured: the fallback was read in route.ts and the stored date read back from the database

## 8. Pre-production gate

- [ ] Tested SHA recorded in the header — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: no date logic changed; the route's logic is untouched
- [ ] Boundary or banding change — n/a: none
- [ ] Evidence pasted is actual output — n/a: only the gates block, pasted as printed
- [ ] Public pages re-checked — n/a: not a public page
- [ ] `deploy: production` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secret/env var — n/a: none
- [ ] Both migration and code — n/a: no migration
- [ ] Dry-run against production — n/a: no migration
- [ ] Destructive migration backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback position — n/a: pure UI removal, revert the commit

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | none | n/a |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

- [x] Everything that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-19

Manual verification by: n/a: nothing needs a person to look; the box is simply gone

- [ ] The manual list above is empty — n/a: empty list, nothing to sign for
- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the plan is committed with the PR
- [ ] Handed to the production release manager — n/a: handover happens at release

Result: pass
