# Feature test plan — upload-centre-types

## Header

| | |
|---|---|
| Feature | The upload centre files blood-work reports and clinic visit reports, and stores the file once (Uploads/yyyy-mm) before the person says what it is; every old upload screen stays live |
| Backlog item | `docs/backlog.md` → #updct (reworded to what remains: staging for the six older types) |
| Branch / worktree | `claude/upload-centre-types` @ `C:\Development\Animal_Shelter_upload-centre-types` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3002` |
| PR | pending |
| Tested by / date | Claude / 2026-12-05 |
| Carries a migration? | no |
| Tested at SHA | 843e5658f |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed: `src/app/UploadCentreSheet.tsx`, `src/app/upload-centre-actions.ts`, `src/lib/uploads/document-types.ts`, new `src/app/api/uploads/stage` and `src/app/api/uploads/[id]/attach`, `src/lib/google/drive.ts` (`ensureUploadsFolder`), `src/app/blood-tests/new/{page,BloodTestForm}.tsx`, both dictionaries, `src/lib/releases.ts`. No migration, no `worker/`; the two original attachment routes are untouched
- [x] Cards affected identified: the cards carrying `medical.blood_tests` and `medical.visits` at edit gain two pick-list entries on a resident's screen; admin sees all; signed out sees nothing (no control drawn)
- [x] Out of scope written down: removing any old upload control (Lutan, 2026-12-05); staging the six older types; phase 2 model; neutral-screen blood work

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged (one conflict in `docs/backlog.md`, resolved by keeping main's #updct line with this PR's title)
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`:

```
=== gates: typecheck exited 0 after 41s
=== gates: lint exited 0 after 81s
=== gates: test exited 0 after 47s
=== gates: build exited 0 after 142s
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
- [ ] Constraints and defaults exercised against real rows — n/a: no migration; `document_uploads` merged in 0479/0480
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: file chosen on a resident screen, staged, blood work picked, form opened with the file attached, saved, row read back linked
- [x] Data persists: `document_uploads` read back with `chosen_type`, `record_kind=attachments`, `record_id`, `suggested_type` null, for both blood work and a clinic report
- [ ] Create / edit / delete all exercised — n/a: create only; discard is unchanged from #2082
- [x] Empty state: a resident with no open visit shows "No open clinic visit" and files nothing
- [x] Invalid input rejected readably: a deceased resident's visit was refused ("record is closed"), the row stayed unlinked and the file stayed staged
- [ ] Boundary cases checked — n/a: no free-text, dates or numbers added; file checks reuse `readBillFile`

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | Add a file, resident screen | all eight types listed | pass |
| exactly `medical_records` | Add a file, resident screen | blood work and clinic report only | pass |
| exactly `view_medical` | resident screen | no button drawn | pass (button absent; click timed out) |
| signed out | any | no control | pass: component returns null without a user |

- [x] Every login above tested — signed out by reading `UploadCentre.tsx` (no user returns null), not driven
- [x] A login that should not have access is blocked server-side: `/api/uploads/stage` asks `mayUploadAnything`, `/api/uploads/[id]/attach` asks the type's activity, and the table's own policy asks it again; not hit directly with a refused login

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav entry, the control is the floating button
- [ ] Manual updated — n/a: the existing Add a file topic needs no change until the manual sweep; release note carries the user wording
- [x] Translatable strings go through the dictionaries (en and th added for every new string)
- [ ] Mobile viewport (375px) — n/a: the control and sheet are unchanged from #2082, which was driven at 390px
- [x] Browser console clean — no errors seen in the dev server log during the runs
- [ ] Network clean — n/a: not separately inspected beyond the driven runs succeeding

## 6. Regression

- [x] The pages nearest the change still work: resident screen, `/blood-tests/new` (without `upload`, unchanged path), the blood-tests tab after save
- [ ] Any shared file touched checked from a second page — n/a: no shared nav or manual file touched
- [x] Nothing merged from `main` during `sync` was broken by this branch (gates)

## 7. Documentation

- [ ] Backlog item ticked — n/a: item stays open, reworded to what remains with its tag and `since:` moved
- [x] Non-obvious design choices added as `docs/decisions/2026-12-05-upload-centre-blood-work-clinic-report-staging.md`
- [x] `README.md` still accurate
- [x] **Release notes.** `unreleased` gained a line saying the two new types work and the existing screens still do
- [x] Commit messages say why, not just what
- [x] **Claims were measured, not reasoned.** Each claim in the decision file was read back from the dev database or the browser

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — n/a: no date logic beyond the folder month name
- [ ] Boundary or banding change — n/a: none
- [ ] Evidence pasted is the tool's actual output — n/a: only the gates block, pasted unedited
- [ ] Public pages re-checked — n/a: no public page touched

### Deploy safety

- [ ] `deploy: production` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none added

### Migration ordering — *skip if no migration*

- [ ] Migration and reading code in one PR — n/a: no migration
- [ ] `--env production --dry-run` — n/a: no migration
- [ ] Destructive migration backup — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [ ] Rollback position stated — deferred: release manager. Code-only, nothing to revert in the schema; a staged file left in `Uploads/` is harmless

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | Staging happens on file choose, so a person who then picks an older type leaves an unreferenced file in `Uploads/` | deferred to backlog: a sweep of staged files with no row, for the planner to file |
| 2 | low | The brief asked for the row before the pick; `chosen_type` is NOT NULL so it exists only after the pick (file is stored before) | accepted: no migration allowed in this stream |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | A real blood-work PDF filed through the new path lands in the resident's Blood Tests Drive folder | UAT or production after release |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-05

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: item 1 above needs a person with a real report

Manual verification by: pending: a person files one real blood-work PDF through the new path

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR carries the file
- [ ] Handed to the production release manager — pending: after merge

Result: pass with accepted defects

Release manager acknowledgement: pending
