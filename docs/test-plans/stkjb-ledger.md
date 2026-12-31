# Feature test plan: the loading scripts keep the storage ledger

## Header

| | |
|---|---|
| Feature | Loading scripts add to and remove from `drive_file_sizes` |
| Backlog item | `docs/backlog.md` → #stkjb, task t5 |
| Branch / worktree | `claude/stkjb-ledger` @ `C:\Development\Animal_Shelter_stkjb-ledger` |
| Dev server | n/a: scripts only, no page changed |
| PR | opened after this plan |
| Tested by / date | Claude, 2026-12-31 |
| Carries a migration? | no |
| Tested at SHA | 9eafd81f7 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: scripts that add or remove Drive files now keep the storage ledger, and a test fails one that does not
- [x] Files/areas touched listed: `scripts/lib/storage-ledger.mjs` (new), `scripts/lib/shelter-drive.mjs`, the two `drive-move-to-*` scripts, `remove-platform-copies.mjs`, `reset-test-data.mjs`, `script-drive-ledger.test.mjs` (new), `shelter-drive.test.mjs`
- [x] Cards affected identified: none; the Admin storage figure is the only thing that reads the ledger
- [x] Anything explicitly **out of scope** written down: t6 (dead links), and the app's folder trash (found, not fixed; see the decision file)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every exit code 0

```
=== gates: typecheck exited 0 after 73s
=== gates: lint exited 0 after 175s
=== gates: test exited 0 after 152s
=== gates: build exited 0 after 412s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: on dev, `upload()` made a ledger row (12 bytes, right shelter) and `trash()` removed it
- [x] Data persists: the row was read back from the database after each step
- [x] Create / edit / delete all exercised: upload, trash, and the go-live upsert run twice inside a rolled-back transaction (one row, nothing left behind)
- [x] Empty state: `ledgerUpsertSql` returns nothing for no files (test)
- [x] Invalid input is rejected: an account with no ledger cannot upload or trash and Drive is not called (test)
- [ ] Boundary cases checked — n/a: ids and integer sizes only; a missing size is skipped by the same filter the empty case tests
- [ ] Role access matrix — n/a: no page, action or policy changed
- [ ] Every login above tested — n/a: no page, action or policy changed
- [ ] A login that should not have access is blocked server-side — n/a: no access changed

## 5. Cross-cutting

- [ ] Nav entry — n/a: no UI surface
- [ ] Manual updated — n/a: no UI surface
- [ ] Translatable strings — n/a: no UI text
- [ ] Mobile viewport — n/a: no UI surface
- [ ] Browser console — n/a: no UI surface
- [ ] Network — n/a: no UI surface

## 6. Regression

- [x] The nearest things still work: `shelter-drive.test.mjs` and `shelter-drive-renew.test.mjs` pass; the four edited scripts pass `node --check`
- [ ] Shared file checked from a second page — n/a: no file under `src/` changed
- [x] **Every fault leaves a test:** `scripts/script-drive-ledger.test.mjs` fails on the old `upload()` and `trash()`
- [ ] Nothing merged from `main` was broken — n/a: sync found nothing to merge
- [ ] Move scripts run end to end — n/a: a real move needs a second Google account and has already been done; the statement they add was run against dev and rolled back
- [ ] `reset-test-data.mjs` and `remove-platform-copies.mjs` run — n/a: they bin real files on a shared Drive; the added call is the same `forget()` the dev proof ran

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` — n/a: the story stays open; task t5 is ticked in `docs/backlog-tasks.json`
- [x] Design choices in `docs/decisions/2026-12-31-scripts-keep-the-storage-ledger.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: scripts run by hand; the only effect is a storage figure that was already corrected overnight
- [x] Commit messages say why, not just what
- [x] Claims in commit messages and the decision file were measured, not reasoned

## 8. Pre-production gate

- [ ] Tested build and deployed-build checks — n/a: nothing in this PR is deployed; the scripts run from a checkout
- [ ] Deploy safety — n/a: no deploy, no new env var
- [ ] Migration ordering — n/a: no migration
- [ ] Rollback — n/a: reverting the commit is the whole rollback; no schema or deployed code

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | The app's folder trash forgets only the folder id, not the files inside | accepted: nightly recount removes the rows; for the planner to file |

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-31

- [ ] The manual list above is empty — n/a: nothing for a person to look at

Manual verification by: n/a: no UI surface, nothing for a person to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links this file
- [ ] Handed to the production release manager — n/a: nothing to deploy

Result: pass with accepted defects

Release manager acknowledgement: n/a: nothing to deploy
