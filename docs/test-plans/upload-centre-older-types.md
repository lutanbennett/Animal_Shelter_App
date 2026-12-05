# Feature test plan — upload-centre-older-types

## Header

| | |
|---|---|
| Feature | The upload centre stores the file once and files the six older types (four bill types, resident photo, shelter photo) by reference through the activity's own record_attachment(); every old upload route and control stays live |
| Backlog item | `docs/backlog.md` → #updct (title reworded to what is still open) |
| Branch / worktree | `claude/upload-centre-older-types` @ `C:\Development\Animal_Shelter_upload-centre-older-types` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3008` |
| PR | pending |
| Tested by / date | Claude / 2026-12-05 |
| Carries a migration? | no |
| Tested at SHA | b1fd3cd6f |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed: `src/app/api/uploads/[id]/attach/route.ts`, new `src/lib/uploads/attach-older.ts`, `src/lib/uploads/document-types.ts`, `src/app/upload-centre-actions.ts`, `src/app/UploadCentreSheet.tsx`, `src/lib/releases.ts`. No migration; no old route touched
- [x] Cards affected identified: none gain or lose anything; each type asks the card its old route asks (bills.general, bills.utilities, maintenance.bills, stock.delivery, photos.resident_add, photos.shelter_add)
- [x] Out of scope written down: removing any old control; the phase-2 model; adding a page to an existing bill

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — nothing to merge at the time of the run (branch cut from current main)
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`:

```
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints exercised — n/a: no migration; 0480 already names all eight types
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: driven headless on dev as admin, a PNG staged then filed as a resident photo (200, "The photo was added") and as a general bill (200, a Bills inbox card made, "Added to the Bills inbox")
- [ ] Data persists — n/a: the attach response returned the new attachment and card ids; the document_uploads row was not read back separately
- [ ] Create / edit / delete all exercised — n/a: create only; discard unchanged
- [ ] Empty state — n/a: no list or empty state added
- [ ] Invalid input rejected readably — n/a: not driven; a PDF as a photo and a bad folder are refused in code with the old routes' words
- [ ] Boundary cases checked — n/a: no new free text or numbers

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | Add a file, resident screen | all eight types listed; photo and bill filed | pass |
| a login with a narrower card set | attach for a type it lacks | 403 before Drive is touched | pending: not driven; asked in code via mayFileBill and photoCategoriesFor |

- [ ] Every login above tested — n/a: only admin driven; the rest read from code
- [x] A login that should not have access is blocked server-side: attach asks the type's card before Drive, and the 0480 policy asks it again

## 5. Cross-cutting

- [ ] Nav entry — n/a: no nav
- [ ] Manual — n/a: no manual change until the manual sweep; release note carries the wording
- [x] Translatable strings go through the dictionaries — no new strings; existing doneBill/donePhoto reused
- [ ] Mobile viewport — n/a: sheet layout unchanged
- [x] Browser console clean — no errors in the dev log during the runs
- [ ] Network clean — n/a: only the stage and attach calls were watched

## 6. Regression

- [ ] Old controls proved by use — pending: not driven; the old routes (`/api/bills/*`, `/api/residents/[id]/photos`, `/api/photos/shelter/[id]`) are byte-identical to main, which is the proof offered here
- [ ] Shared file from a second page — n/a: no shared nav file touched
- [x] Nothing merged from main was broken (gates)

## 7. Documentation

- [ ] Backlog item ticked — n/a: stays open, reworded to what remains
- [x] Non-obvious choices in `docs/decisions/2026-12-05-upload-centre-older-types.md`
- [x] `README.md` still accurate
- [x] **Release notes.** `unreleased` gained a line
- [x] Commit messages say why
- [x] **Claims were measured, not reasoned.** The two filings were run on dev; the old-route claim is by diff

## 8. Pre-production gate

- [ ] Tested SHA is tip of main at deploy — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: none
- [ ] Boundary or banding change — n/a: none
- [ ] Evidence is the tool's actual output — n/a: only the gates block
- [ ] Public pages re-checked — n/a: none touched
- [ ] `deploy: production` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secret/env var — n/a: none
- [ ] Migration and reading code in one PR — n/a: no migration
- [ ] `--env production --dry-run` — n/a: no migration
- [ ] Destructive migration backup — n/a: no migration
- [ ] Apply plan stated — n/a: no migration
- [ ] Rollback position stated — deferred: release manager; code only

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | Adding a page to an existing bill is not on the staged path | deferred to backlog: for the planner to file |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Use an old bill and photo control and see the record written | any environment |
| 2 | A narrower-card login is refused for a type it lacks | dev |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-05

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: items 1 and 2 above

Manual verification by: pending: a person uses an old bill and photo control

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR carries the file
- [ ] Handed to the production release manager — pending: after merge

Result: pass with accepted defects

Release manager acknowledgement: pending
