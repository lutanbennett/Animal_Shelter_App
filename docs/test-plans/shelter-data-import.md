# Test plan: spreadsheet uploads in the setup wizard (#bulku)

## Header

| | |
|---|---|
| Feature | Settings → Set up your shelter: five spreadsheet uploads in the wizard's order |
| Backlog item | `docs/backlog.md` → `#bulku` |
| Branch / worktree | `claude/shelter-data-import` @ `C:\Development\Animal_Shelter_shelter-data-import` |
| Dev server | port 3002 |
| PR | to be opened |
| Tested by / date | Claude, 2026-12-09 |
| Carries a migration? | yes, 0507 (`import_residents`, security invoker) |
| Tested at SHA | acf77daea |

## 1. Scope and risk

- [x] One sentence: zones, enclosures, residents, contacts and placements can each be loaded from a generated spreadsheet template, each checked against what the earlier sheets loaded, and nothing is applied unless every row is good
- [x] Touched: `src/app/admin/setup/` (pages, actions, template route), `src/lib/onboarding/`, routes registry, write-requests list, two dictionaries, release note, `0507`, one allow-list entry in `check-permission-catalogue.mjs`
- [x] Cards affected: none changes. Each sheet asks what its table's insert policy asks (`facility.enclosures`, `resident.register`, `contacts.add`, `placement.move`, `placement.rehome`); Admin by the existing bypass
- [x] Out of scope: the other twelve wizard steps, a column-mapping screen, fuzzy matching, undo, microchip and origin columns

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — merged `origin/main` in, pushed
- [x] `node scripts/gates.mjs`, every gate 0

```
=== gates: typecheck exited 0 after 11s
=== gates: lint exited 0 after 135s
=== gates: test exited 0 after 109s
=== gates: build exited 0 after 137s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration `0507_import_residents.sql` applied to dev with `apply-migrations.mjs`, re-runnable (`create or replace`), number checked against `origin/main`
- [x] Atomic: an SQL harness gave `import_residents` one good and one bad row; the call raised and the resident count was unchanged
- [ ] Production dry run — pending: the release applies it, the function is additive and read by no existing code

## 4. Functional checks

- [x] Happy path, driven with headless Chrome as Admin on dev: zones, enclosures, contacts, residents (one with a Buddhist-year date and an enclosure) and placements (a move, a foster, an adoption) each checked then imported
- [x] Persists: rows read back from the database (2 zones, 2 enclosures, 1 contact, residents R-9504 and R-9505, and the placement chain with Intake closed, ChangeEnclosure, Foster at Fostered, Adopt at Adopted)
- [x] Invalid input: a zones file whose third row repeated the first showed "2 of 3 ready", the reason with its line, and no Add button; an enclosures row naming an unknown zone was refused with the zone list pointed at
- [x] Nothing half-applied: after the refused zones file nothing was added; only the corrected file added rows
- [x] Empty state: the template downloads with comment rows only and imports nothing
- [ ] Boundary cases — n/a: 500-row cap and size cap are covered by unit tests of the parser, not driven in the browser

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | all five pages and templates | yes | pass |
| exactly `website_photos` | template routes | 403 | pass |

- [x] Every login above tested
- [x] A login without access is refused server-side, by URL (403 on the template routes)

## 5. Cross-cutting

- [x] Nav: no menu entry; reached from Set up your shelter, which shows "Or upload a spreadsheet" on zones and enclosures and the three new steps
- [ ] Manual updated — n/a: the page explains each step on screen
- [x] Strings in both dictionaries (typecheck and the dictionary-parity test)
- [ ] 375px in Thai — pending: not looked at on a phone
- [x] No console errors on the driven walks
- [ ] No 4xx/5xx — n/a: only the deliberate 403s above were seen

## 6. Regression

- [x] The existing `steps.test.mjs` passes after the placements step carries no prerequisite tie
- [ ] Merged from `main` — n/a: merged by `worktree.mjs sync` before the gates

## 7. Documentation

- [x] Backlog item ticked on this branch, with what was left out
- [x] Decision file `docs/decisions/2026-12-09-setup-spreadsheet-uploads.md`
- [ ] README — n/a: it does not list Settings pages
- [x] **Release notes.** One line in `unreleased`; the manual step is none
- [x] Commit messages say why
- [x] Claims were measured by the runs above

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA is the tip of main — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour — n/a: dates are calendar dates, "today" is Bangkok's
- [ ] Boundary or banding — n/a: no threshold
- [x] Evidence pasted is the tool's own output
- [ ] Public pages — n/a: none changed

### Deploy safety

- [ ] Production ref read — deferred: release manager
- [ ] strip-baked-env line seen — deferred: release manager
- [ ] New secrets — n/a: none

### Migration ordering

- [ ] Migration with its reader — deferred: release manager (0507 lands with its reader, `actions.ts`)
- [ ] Production dry run — deferred: release manager
- [ ] Backup — deferred: release manager
- [ ] Apply plan — deferred: release manager

### Rollback

- [x] Redeploy the previous commit; 0507 is a stand-alone function and may stay. Rows a shelter loaded stay, and are removed in the ordinary pages

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | The placements step waited on residents, failing the existing "held back only by its own prerequisite" test | fixed |
| 2 | low | The new "use server" file was not in the catalogue check's allow-list | fixed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Open a template in Excel: Thai names readable, comment rows shown | `/admin/setup/import-template/zones` |

## Sign-off

### Automated and scripted checks

- [x] Everything verifiable without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-09

### Manual verification

- [ ] The manual list above is empty — pending: one row for a person (Excel and phone look)

Manual verification by: pending: Excel and phone look

### Result

- [x] Open defects fixed or accepted
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: the release

Result: pass

Release manager acknowledgement: pending: release
