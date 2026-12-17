# Feature test plan: add a prescription from a visit's report (#rxcap t5)

## Header

| | |
|---|---|
| Feature | Add a prescription from the report on a clinic visit, with a proposed mg/kg dose, running-course check and Replace |
| Backlog item | `docs/backlog.md` → #rxcap, task t5 |
| Branch / worktree | `claude/rxcap-app` @ `C:\Development\Animal_Shelter_rxcap-app` |
| Dev server | port 3012 |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-17 |
| Carries a migration? | no |
| Tested at SHA | c5ede700d |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed: clinic visit page and report section, prescription form, new and edit pages and write path, Settings → Medications, `src/lib/prescriptions/`, both dictionaries, manual, one permission pin
- [x] Cards affected identified: cards giving `medical.prescriptions` edit get the button; `stock.medications` governs "Add new medication"
- [x] Anything explicitly **out of scope** written down: the forecast side of owner-supplied is t8, a separate PR; editing a course onto another's dates is not refused; Replace is not one database transaction

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every exit code `0`

```
gates: this branch is 1 commit(s) behind origin/main; scoping uses the merge-base, but run "node scripts/worktree.mjs sync" first if the answer surprises you
=== gates: typecheck exited 0 after 8s
=== gates: lint exited 0 after 144s
=== gates: test exited 0 after 72s
=== gates: build exited 0 after 61s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration; 0559 was applied by #2463
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end (driven: button on the report, dose 10 mg/kg × 20 kg ÷ 400 mg = 0.5, saved; row read back with `source_attachment_id` set and `owner_supplied` true)
- [x] Data persists (read back from the database)
- [x] Create exercised; Replace read back (old course ended 2026-12-14, new one from 2026-12-15); a medicine with a strength added on Settings → Medications and read back
- [ ] Empty state renders sensibly — n/a: no new list
- [x] Invalid input is rejected with a readable message (Replace not ticked: nothing saved; another resident's report id: "nothing was saved", row count unchanged)
- [x] Boundary cases checked (`dose.test.mjs`: tiny dose, missing weight or strength, IU against a mass unit, same-day and later courses, month end)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | Settings → Medications (aal2) | adds a medicine with strength | pass |
| exactly `record_vet_care` | visit, form | button and form; no "Add new medication" | pass |
| exactly `view_medical` | visit; form URL | no button; `/no-access` | pass |
| signed out | form URL | `/login` | pass |

- [x] Every login above tested
- [x] A login that should not have access is blocked server-side

## 5. Cross-cutting

- [ ] Nav entry — n/a: no new page
- [x] Manual updated (`src/lib/manual/en.ts`)
- [ ] Translatable strings checked at `/management/translations` — n/a: dictionary strings in both languages, typechecked; no data labels
- [x] Mobile viewport (375px) — no overflow on the visit page or the form
- [x] Browser console clean
- [x] Network clean (no 4xx or 5xx)

## 6. Regression

- [x] The pages nearest the change still work (clinic visit, add prescription, Settings → Medications; edit page compiled by the build, not opened)
- [ ] Shared file loaded from a second page — n/a: `record.ts` also serves the assistant, which dev cannot run without a model; the only change to its path is the new refusal of a second running course
- [x] Nothing merged from `main` during `sync` was broken (it brought backlog files only)

## 7. Documentation

- [x] Backlog task ticked in `docs/backlog-tasks.json` (t5; the story stays open)
- [x] Decision file `docs/decisions/2026-12-17-prescription-capture-app.md`
- [x] `README.md` still accurate
- [x] **Release notes.** One line added to `unreleased`
- [x] Commit messages say why, not just what
- [x] Claims in commit messages and decision files were measured

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour — deferred: release manager (no new "today" logic beyond the existing form's)
- [ ] Boundary assertions — deferred: release manager (covered by `dose.test.mjs`)
- [ ] Evidence is tool output — deferred: release manager
- [ ] Public pages re-checked — deferred: release manager
- [ ] Deploy target ref — deferred: release manager
- [ ] `strip-baked-env` line — deferred: release manager
- [ ] New secrets — deferred: release manager (none added)
- [ ] Migration ordering — deferred: release manager (0559 must be on production before this deploys)
- [ ] Production dry run — deferred: release manager
- [ ] Backup — deferred: release manager
- [ ] Apply plan — deferred: release manager
- [ ] Rollback position — deferred: release manager

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | The permission pins did not list the two activities the prescription pages now ask | fixed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The new Thai wording reads well | Add Prescription, in Thai |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-17

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Thai wording

Manual verification by: pending: a person to read the new Thai wording

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: the PR is opened after this commit
- [ ] Handed to the production release manager — pending: with the release

Result: pass

Release manager acknowledgement: pending: release pass
