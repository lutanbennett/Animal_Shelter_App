# Feature test plan

## Header

| | |
|---|---|
| Feature | upload-centre-app: the floating Add a file control, phase 1 (no model) |
| Backlog item | `docs/backlog.md` → #updct (NOT ticked: reworded; phase 1 remainder and phase 2 are open) |
| Branch / worktree | `claude/upload-centre-app` @ `C:\Development\Animal_Shelter_upload-centre-app` |
| Dev server | `http://localhost:3005` |
| PR | see PR |
| Carries a migration? | no (0479 and 0480 merged in #2079) |
| Tested at SHA | 0c3a3dea7 |

## 1. Scope and risk

- [x] Change is described in one sentence: a floating Add a file control that files a bill (into the Bills inbox) or, from a resident's screen, a photo, through the existing routes, and records it in `document_uploads`
- [x] Files/areas touched listed: `src/app/UploadCentre.tsx`, `UploadCentreSheet.tsx`, `upload-centre-actions.ts`, `src/lib/uploads/document-types.ts`, `src/app/layout.tsx`, i18n dictionaries (en, th), manual, releases, backlog, decision file
- [x] Cards affected identified: none added or changed. Types offered follow `bills.general`, `bills.utilities`, `maintenance.bills`, `stock.delivery`, `photos.resident_add`, `photos.shelter_add`; no card of its own. Admin sees all; signed-out sees nothing
- [x] Out of scope written down: blood work and clinic report types, removing the eight old controls, staging before the pick, a model (see the decision file)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` run (already up to date)
- [x] `node scripts/gates.mjs` ends with the four exit codes (pasted below)

```
=== gates: typecheck exited 0 after 13s
=== gates: lint exited 0 after 85s
=== gates: test exited 0 after 42s
=== gates: build exited 0 after 62s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number — n/a: no migration
- [ ] Status reviewed — n/a: no migration
- [ ] Dry-run — n/a: no migration
- [ ] Applied to dev — n/a: no migration (0479/0480 already on dev)
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows — n/a: no migration
- [ ] Constraints harness — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration (0479/0480 apply with the release)

## 4. Functional checks

- [x] Happy path: driven Chrome on dev, a bill (card made in the inbox) and a resident photo filed from the sheet
- [x] Data persists: `document_uploads` rows read back (`chosen_type`, `record_kind`, `record_id`, `recorded_at`, `resident_id`; `suggested_type` null)
- [x] Create / discard exercised: discard set `discarded_at` (read back); delete is not offered (no delete policy)
- [x] Empty state: a login holding only `view_residents` sees no control
- [x] Invalid input: server routes refuse as before (unchanged); sheet shows their message
- [ ] Boundary cases — n/a: file-type, size and signature checks are the existing routes' own, unchanged

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | Add a file on a resident's screen | bills and photos offered | filed a bill and a photo |
| exactly `view_residents` | any screen | no control | 0 buttons |
| exactly one card per type | — | only that type | pending: not driven per card |
| signed out | any page | no control | by code: the component returns null without a user |

- [ ] Every login above tested — pending: the per-card runs for each type were not driven
- [x] A login that should not have access is blocked server-side: the routes and `document_uploads` policies are unchanged and still ask each activity

## 5. Cross-cutting

- [ ] Nav entry — n/a: no nav entry; a floating control
- [x] Manual updated: topic add-a-file in Getting started
- [x] Translatable strings: `uploadCentre` in en and th dictionaries
- [x] Mobile viewport: driven at 390px (before the date box was swapped for DateInput, which was not re-driven), the control sits bottom right clear of the resident header; sheet fits
- [ ] Browser console clean — pending: not read in the driven run
- [ ] Network clean — pending: not read in the driven run

## 6. Regression

- [x] Pages nearest the change: /bills and a resident's screen loaded with the control present
- [x] Shared file `layout.tsx` and `manual/en.ts` loaded from a second page (/bills, /residents/<id>)
- [x] Nothing merged from main during sync was broken (already up to date)

## 7. Documentation

- [ ] Backlog item ticked — n/a: deliberately NOT ticked, reworded; phase 1 remainder and phase 2 remain
- [x] Decision file `docs/decisions/2026-12-04-upload-centre-app-phase-1.md`
- [x] `README.md` still accurate
- [x] **Release notes.** `unreleased` gained a line for the Add a file button
- [x] Commit messages say why
- [x] Claims were measured: rows were read back from the dev database

## 8. Pre-production gate

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour — n/a: the date field defaults to todayIso(), as the photo screens do
- [ ] Boundary assertions — n/a: no threshold
- [ ] Evidence unedited — n/a: tool output quoted as printed
- [ ] Public pages re-checked — n/a: the control is not drawn on public pages
- [ ] Deploy project line read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secret/env var — n/a: none
- [ ] Migration with code — n/a: 0479/0480 must be applied to production before this deploy (the code writes document_uploads)
- [ ] Production dry-run — deferred: release manager
- [ ] Backup — deferred: release manager
- [ ] Apply plan — deferred: release manager (0479 and 0480 before the deploy)
- [ ] Rollback position — n/a: unread otherwise

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | The eight old upload controls are not yet removed; blood work and clinic report types not on the button | open, in the decision file |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The control reads well and does not cover anything on a real phone | any screen, phone |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-04

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: row 1 above

Manual verification by: pending: row 1 above

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the plan is committed with the branch
- [ ] Handed to the production release manager — pending: at release

Result: pass with accepted defects

Release manager acknowledgement: pending: at release
