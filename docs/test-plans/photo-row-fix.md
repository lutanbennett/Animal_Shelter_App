# Feature test plan

## Header

| | |
|---|---|
| Feature | Receipt photos: the matched run puts each photo on its own bill, not the next one down |
| Backlog item | `docs/backlog.md` → #blimp t67, t72 |
| Branch / worktree | `claude/photo-row-fix` @ `C:\Development\Animal_Shelter_photo-row-fix` |
| Dev server | n/a: script only |
| PR | see PR |
| Tested by / date | Claude / 2026-12-27 |
| Carries a migration? | no |
| Tested at SHA | dbbef486c |

## 1. Scope and risk

- [x] Change is described in one sentence: the photo-attach script reads the import file with its header kept, so import row n is line n and a photo reaches its own bill
- [x] Files touched: `scripts/attach-bill-photos.mjs`, `scripts/lib/bill-photo-match.mjs`, its test, a decision file
- [ ] Cards affected — n/a: no app code changed; the script writes as a person holding bills.all would, through the service path
- [x] Out of scope: attaching the receipts the old fault left off (its own dry run and Lutan's yes); the 756 misplaced ones were moved by a one-off script, described in the decision file

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — already up to date
- [x] `node scripts/gates.mjs` ends with one line:

```
=== gates: typecheck exited 0 after 197s
=== gates: lint exited 0 after 566s
=== gates: test exited 0 after 251s
=== gates: build exited 0 after 601s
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

- [ ] Happy path works end to end — pending: the production dry run of the fixed script, from the main checkout after merge (a worktree has no production settings, on purpose)
- [ ] Data persists — n/a: the write path is unchanged from t67, which was read back on UAT
- [ ] Create / edit / delete — n/a: attach only; it never creates, edits or deletes a bill
- [x] Empty state: a photo with no matching bill is reported and listed, not attached (unit test)
- [x] Invalid input: a non-JPEG is refused per photo, a failed insert trashes the upload
- [x] Boundary cases: a new test goes through real file text (BOM, CRLF, header, a gap in the sheet numbers); with the old fault put back it fails (5 pass, 1 fail), with the fix all 6 pass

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
- [x] Every fault leaves a test: `scripts/bill-photo-match.test.mjs`, last test
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [ ] Backlog item — n/a: t67 is already ticked and t72 stays open; the note goes on the backlog branch
- [x] Decision file `docs/decisions/2026-12-27-receipts-one-bill-off.md`
- [ ] README — n/a: no behaviour of the app changed
- [ ] **Release notes.** n/a: a script; the app does not change
- [x] Commit messages say why, not just what
- [x] Claims were measured: the counts in the decision file were read from production on 2026-12-27, before and after the move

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
| 1 | major | 756 receipts on production were one bill off (run of 2026-12-25) | fixed: moved and read back 2026-12-27 |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Open a few bills on production and see that the receipt shown is that bill's | Bills |

## Sign-off

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-27

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Lutan opening a few bills on production

Manual verification by: pending: Lutan opening a few bills on production

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the plan is in the branch
- [ ] Handed to the production release manager — n/a: no deploy; production apply is a script run waiting on Lutan

Result: pass

Release manager acknowledgement: pending: not a release
