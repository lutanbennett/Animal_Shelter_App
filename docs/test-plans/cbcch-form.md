# Test plan: CBC values on the blood test form

| | |
|---|---|
| Feature | CBC value boxes on the blood test form |
| Backlog item | `docs/backlog.md` → #cbcch t3 |
| Branch / worktree | `claude/cbcch-form` @ `C:\Development\Animal_Shelter_cbcch-form` |
| Dev server | port 3006 |
| PR | see GitHub |
| Tested by / date | Claude, 2026-12-29 |
| Carries a migration? | no |
| Tested at SHA | 8483a159a |

## 1. Scope and risk

- [x] One sentence: the blood test form takes each CBC value with its unit and range, marks out-of-range ones, saves them and shows them on the Blood Tests page
- [x] Areas: `src/app/blood-tests/new/`, blood tests section and list, `src/lib/medical/cbc.ts`, audit listing, en/th dictionaries, manual, release note
- [x] Cards: those granting `medical.blood_tests` (medical_records, record_vet_care, medical_triage write; view_medical and others read); admin unaffected; public not affected
- [x] Out of scope: the loader (t4), charts (t5), editing saved values, the resident archive export

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — merged; one conflict in `src/lib/releases.ts`, both notes kept
- [x] `node scripts/gates.mjs`

```
=== gates: typecheck exited 0 after 68s
=== gates: lint exited 0 after 109s
=== gates: test exited 0 after 112s
=== gates: build exited 0 after 208s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration, the table is 0657 (#2907)

## 4. Functional checks

- [x] Happy path: driven in headless Chrome, a CBC with one value in range, one below, one added "<0.1"
- [x] Data persists: reloaded and read back from the page
- [ ] Create / edit / delete — n/a: create only; blood tests have no edit screen and delete is unchanged
- [x] Empty state: a test with no values draws nothing extra (older chemistry test on the same page)
- [x] Invalid input: bad range and duplicate line refused (unit tests in `cbc.test.mjs`)
- [x] Boundary cases: range edges, "<" and ">", thousands separator, empty lines (unit tests)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| exactly medical_records, view_residents | form and Blood Tests page | yes | pass |
| dev management login (no blood test card) | form | refused | pass, /no-access |

- [x] Logins above tested
- [x] A login without access is blocked server-side (direct URL went to /no-access; the save action and the table's policies are unchanged)

## 5. Cross-cutting

- [ ] Nav entry — n/a: no new page
- [x] Manual updated (`src/lib/manual/en.ts`, Logging a blood test)
- [ ] Translations checked at /management/translations — n/a: interface strings added to the en and th dictionaries, not content rows
- [x] Mobile viewport: 390px, no horizontal overflow (screenshot taken)
- [x] Console: two 404 resource loads, no React errors
- [ ] Network — n/a: the two 404 loads were not traced; no save or page request of this feature failed in the driven run

## 6. Regression

- [x] Blood Tests page with an existing chemistry test and attachment renders as before
- [ ] Shared files from a second page — n/a: the only shared changes are new dictionary keys and one audit table entry, covered by check-audited-tables (ok)
- [ ] Every fault leaves a test — n/a: a new feature, no fault fixed
- [x] Nothing merged from `main` broke: gates run on the merged head; the loader's analyte names adopted and the save driven again with them

## 7. Documentation

- [x] Backlog task t3 ticked in `docs/backlog-tasks.json`
- [x] Decision file added
- [ ] README — n/a: nothing it describes changed
- [x] **Release notes.** Line added to `unreleased`, tagged by card
- [x] Commit messages say why
- [x] Claims were measured

## 8. Pre-production gate

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour — n/a: no new date logic
- [ ] Boundary assertions — n/a: ranges are covered by unit tests, no date banding
- [ ] Evidence is tool output — deferred: release manager
- [ ] Public pages — n/a: no public page touched
- [ ] Deploy line read — deferred: release manager
- [ ] strip-baked-env — deferred: release manager
- [ ] New secrets — n/a: none
- [ ] Migration and code in one PR — n/a: no migration here; production needs 0657 applied (#2907) before this deploys
- [ ] Production dry run — deferred: release manager
- [ ] Backup — n/a: nothing destructive
- [ ] Apply plan — deferred: release manager, 0657 to production before the deploy
- [ ] Rollback — deferred: release manager

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything verifiable without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-29

### Manual verification

- [x] The manual list above is empty

Manual verification by: n/a: the manual list is empty; screenshots were looked at by Claude

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the plan is committed on this branch and shows in the PR diff
- [ ] Handed to the production release manager — pending: the release manager reads this plan at release

Result: pass
