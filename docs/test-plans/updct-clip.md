# updct-clip test plan

## Header

| | |
|---|---|
| Feature | A paperclip in the assistant to attach files |
| Backlog item | `docs/backlog.md` → `#updct` t4 |
| Branch / worktree | `claude/updct-clip` @ `C:\Development\Animal_Shelter_updct-clip` |
| Dev server | `http://localhost:3005` |
| PR | opened after this plan |
| Tested by / date | Claude, 2026-12-30 |
| Carries a migration? | no |
| Tested at SHA | 1b915afe9 |

## 1. Scope and risk

- [x] Change is described in one sentence: the assistant gets a paperclip (take a photo or choose files) that opens the Add a file form, nothing stored before Save
- [x] Files touched: `src/app/AddFileForm.tsx` (form moved out of `UploadCentreSheet.tsx`), `UploadCentreSheet.tsx` (opens for the paperclip), `src/components/assistant/`, `src/lib/assistant/data.ts`, `src/lib/uploads/resident-path.ts` and `attach-handoff.ts`, `worker/csp-client-fetch.test.mjs` (moved allow-list entry), two-language baseline (one line), dictionaries, manual, release note
- [x] Cards affected: any login with the assistant card and at least one card that lets it file something (the same question `/api/uploads/stage` asks, via `offeredTypes()`); Admin the same; signed out unaffected
- [x] Out of scope written down: the Add a file button stays (t6); reading the words typed with the files is t5

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` already up to date
- [x] `node scripts/gates.mjs`:

```
=== gates: typecheck exited 0 after 30s
=== gates: lint exited 0 after 190s
=== gates: test exited 0 after 194s
=== gates: build exited 0 after 146s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number — n/a: no migration
- [ ] Status reviewed — n/a: no migration
- [ ] Dry run reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows — n/a: no migration
- [ ] Constraints harness — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path: headless Chrome on dev, two files attached, "A bill or receipt", Save; both filed to the Bills inbox. From the slide-over, a blood-work report for a chosen animal opened the blood test form with the file attached and the panel closed. Re-run after the form moved into the header sheet
- [x] Data persists: two `document_uploads` rows read back with the service role, `chosen_type=general_bill`, `record_kind=bills_inbox`, a `record_id`; no upload request was made before Save
- [ ] Create / edit / delete — n/a: the feature only creates; the sheet's "wrong type" discard is unchanged code
- [ ] Empty state — n/a: no list is added; with no files picked there is no form
- [ ] Invalid input — n/a: file checks are the stage route's, unchanged; Save is disabled until a kind is picked
- [x] Boundary: several files at once; with no animal chosen only the kinds that need none are offered, and choosing one adds the others

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| exactly `assistant` + `record_bill` + `add_photos` | `/assistant` | paperclip; bill, and shelter photo once an animal is chosen | as expected |
| exactly `assistant` | `/assistant` | no paperclip | as expected |
| exactly `assistant` + `medical_records` | slide-over | paperclip; blood work and clinic report once an animal is chosen | as expected |
| admin | `/assistant` | paperclip, all kinds | paperclip and every kind seen; its save was not completed because the shared admin dev login was re-keyed mid-run |
| signed out | `/assistant` | sign-in page | not re-run |

- [ ] Every login above tested — n/a: signed out was not re-run, since this PR touches no sign-in or page gate; the other rows were driven
- [x] A login without the access: no paperclip, and the server checks behind `/api/uploads/stage` and the actions are unchanged

## 5. Cross-cutting

- [ ] Nav entry — n/a: no nav change
- [x] Manual line added to the assistant topic in `src/lib/manual/en.ts`
- [x] Strings added in English, Thai and Lao dictionaries
- [x] Mobile viewport 375px: form and typing row fit (screenshot; only the Next dev badge overlaps, which production does not have)
- [x] Browser console: only 404s from `/api/pi-status`, which dev has no Pi for
- [x] Network: the two uploads and their filing returned success

## 6. Regression

- [x] Header Add a file on `/assistant`: added a bill and "Add another" reset the form
- [x] Shared files loaded: `/assistant` page and slide-over
- [ ] Every fault leaves a test — n/a: a new feature, no fault fixed
- [x] Nothing merged from `main` during sync

## 7. Documentation

- [x] Task `updct.t4` ticked in `docs/backlog-tasks.json`
- [ ] Decision file — n/a: the one choice (one shared form) is recorded in the AddFileForm comment and the PR
- [ ] README — n/a: does not describe the assistant's controls
- [x] **Release notes.** Line added to `unreleased`, tagged `assistant`
- [x] Commit messages say why
- [x] Claims were measured by the runs above

## 8. Pre-production gate

- [ ] Tested SHA is tip of main at deploy — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke test on test.lannacare.org — deferred: release manager
- [ ] Timezone behaviour — n/a: no date logic changed
- [ ] Boundary band assertions — n/a: no threshold changed
- [x] Evidence in this plan is the tool's output
- [ ] Public pages — n/a: no public page changed
- [ ] Deploy target line — deferred: release manager
- [ ] strip-baked-env — deferred: release manager
- [ ] New secrets — n/a: none
- [ ] Migration ordering — n/a: no migration
- [ ] Production dry run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [x] Rollback: redeploy the previous SHA; no schema to undo

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | On a real phone, "Take a photo" opens the camera | Assistant |

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-30

### Manual verification

- [ ] The manual list is empty or checked — pending: camera on a real phone

Manual verification by: pending: camera on a real phone

### Result

- [x] Open defects are fixed or accepted
- [x] Checklist pasted into the PR
- [ ] Handed to the release manager — pending: at release time

Result: pass
