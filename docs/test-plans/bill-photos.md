# Feature test plan

## Header

| | |
|---|---|
| Feature | Attach matched receipt photos to loaded bills |
| Backlog item | `docs/backlog.md` → #blimp t67 |
| Branch / worktree | `claude/bill-photos` @ `C:\Development\Animal_Shelter_bill-photos` |
| Dev server | n/a: script only |
| PR | see PR |
| Tested by / date | Claude / 2026-12-26 |
| Carries a migration? | no |
| Tested at SHA | 5717cbe44 |

## 1. Scope and risk

- [x] Change is described in one sentence: a script attaches the 835 matched photos to bills already loaded, never creating a bill
- [x] Files touched: `scripts/attach-bill-photos.mjs`, `scripts/lib/bill-photo-match.mjs`, its test, a decision file, a note on t67
- [ ] Cards affected — n/a: no app code changed; the script writes as a person holding bills.all would, through the service path
- [x] Out of scope: production apply (needs Lutan's yes), Novel receipts, the 98 bills not found, #bldat t4

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — already up to date
- [x] `node scripts/gates.mjs` ends with one line:

```
=== gates: typecheck exited 0 after 202s
=== gates: lint exited 0 after 418s
=== gates: test exited 0 after 127s
=== gates: build exited 0 after 274s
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
- [ ] Constraints exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: 3 photos uploaded to UAT's Drive and attached; bytes read back are JPEGs, date_taken equals bill date
- [x] Data persists: rows read back from UAT's attachments table
- [ ] Create / edit / delete — n/a: attach only; it never creates, edits or deletes a bill
- [x] Empty state: a photo with no matching bill is reported, not attached (production dry run)
- [x] Invalid input: a non-JPEG is refused per photo, a failed insert trashes the upload
- [x] Boundary cases: split pages, year/month-precision dates, ties and missing rows covered in `scripts/bill-photo-match.test.mjs`

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | n/a | script, no screen | n/a |

- [ ] Every login above tested — n/a: no screen; the script is run by Claude with the service token
- [ ] A login that should not have access is blocked — n/a: no screen or route added

## 5. Cross-cutting

- [ ] Nav entry — n/a: no UI
- [ ] Manual updated — n/a: no UI
- [ ] Translatable strings — n/a: no UI
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console — n/a: no UI
- [ ] Network clean — n/a: no UI

## 6. Regression

- [ ] Pages nearest the change — n/a: no app code changed
- [ ] Shared file touched — n/a: no shared file changed
- [ ] Every fault leaves a test — n/a: not a fault fix; matching logic has `scripts/bill-photo-match.test.mjs`
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item: t67 left open with a progress note (production not done), per the brief
- [x] Decision file `docs/decisions/2026-12-26-attach-bill-photos.md`
- [ ] README — n/a: no behaviour of the app changed
- [ ] **Release notes.** n/a: a one-off script; nobody in the app notices until the production apply
- [x] Commit messages say why, not just what
- [x] Claims were measured: counts come from the dry run on production and the UAT run

## 8. Pre-production gate

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: no date-of-today logic
- [ ] Boundary or banding change — n/a: no threshold change
- [ ] Evidence pasted is unedited — n/a: gates block is the tool's own output
- [ ] Public pages re-checked — n/a: no public page touched
- [ ] Deploy line read — deferred: release manager
- [ ] strip-baked-env — deferred: release manager
- [ ] New secret/env var — n/a: none added
- [ ] Migration and code together — n/a: no migration
- [ ] Production dry-run of migrations — n/a: no migration
- [ ] Backup for destructive migration — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback — n/a: no deploy; attachments added by a run can be removed by deleting their attachments rows and trashing the files

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | minor | UAT shelter's recorded Drive root is production's, so UAT uploads 404 | accepted: set to the UAT folder for the proof; a refresh overwrites it (already "found, not fixed" in a 2026-12-18 decision) |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Open one UAT bill's page signed in and see the image open (the file and row were read back; the page itself was not driven) | uat.lannacare.org |

## Sign-off

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-26

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the UAT bill page look

Manual verification by: pending: one UAT bill page opened with its image

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the plan is in the branch
- [ ] Handed to the production release manager — n/a: no deploy; production apply is a script run waiting on Lutan

Result: pass

Release manager acknowledgement: pending: not a release
