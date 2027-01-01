# Feature test plan

## Header

| | |
|---|---|
| Feature | Warn when a blood report's name, species or sex does not match the animal |
| Backlog item | `docs/backlog-tasks.json` → btchk.t4 |
| Branch / worktree | `claude/btchk-warn` @ `C:\Development\Animal_Shelter_btchk-warn` |
| Dev server | `http://localhost:3009` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-31 |
| Carries a migration? | no |
| Tested at SHA | ab76f6f0e |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: the loader asks, and the blood test form warns, when the report's name, species or sex does not match the animal
- [x] Files/areas touched listed: `scripts/upload-blood-work.mjs`, `src/lib/blood-values/report-match.ts`, `src/app/blood-tests/new/`, dictionaries, the upload-blood-work skill, release note
- [x] Cards affected identified: whoever can log a blood test (`medical.blood_tests` edit), and Admin; signed-out public not affected
- [x] Anything explicitly **out of scope** written down: attaching a file to an existing test has no check (decision file)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs`

```
=== gates: typecheck exited 0 after 27s
=== gates: lint exited 0 after 263s
=== gates: test exited 0 after 335s
=== gates: build exited 0 after 512s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration steps — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: matching details show no warning; the loader dry run with all three confirmed completes and rolls back
- [ ] Data persists — n/a: the three boxes are not saved, and no test row was saved
- [ ] Create / edit / delete all exercised — n/a: nothing new is created, edited or deleted
- [x] Empty state renders sensibly: untouched boxes show no warning
- [x] Invalid input is rejected with a readable message: Save with an unticked warning is stopped by the browser; the loader names what differs
- [x] Boundary cases checked: blank, unknown and unrecognised words (`report-match.test.mjs`)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | unchanged | the form | not driven: access rules unchanged |
| exactly `medical_records` | `/blood-tests/new` | form with the check | warning seen |
| management role (transient context) | `/blood-tests/new` | refused without the activity | `/no-access` |
| signed out | unchanged | sign-in | not driven: access rules unchanged |

- [ ] Every login above tested — n/a: no access rule changed; the page's own check is untouched
- [x] A login that should not have access is blocked server-side (hitting the URL directly went to `/no-access`)

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: the form explains the three boxes in its own hint
- [ ] Translatable strings at `/management/translations` — n/a: dictionary strings (English, Thai, Lao), not shelter-entered content
- [x] Mobile viewport (375px): measured overflow 0, screenshot read
- [x] Browser console clean apart from a 404 on `/api/pi-status`, which this change does not call
- [x] Network clean on the feature: the only 404 was `/api/pi-status`

## 6. Regression

- [x] The pages nearest the change still work: `/blood-tests/new` with its CBC value boxes
- [ ] Shared files checked from a second page — n/a: only new dictionary keys and a new release line
- [x] **Every fault leaves a test.** `src/lib/blood-values/report-match.test.mjs`
- [x] Nothing merged from `main` during `sync` was broken by this branch (gates ran after the merge; the browser check ran on the merged form)

## 7. Documentation

- [x] Backlog task ticked on this branch (btchk.t4)
- [x] Non-obvious design choices added: `docs/decisions/2026-12-31-blood-report-animal-check.md`
- [ ] `README.md` still accurate — n/a: it does not describe this form or the loader's plan
- [x] **Release notes.** One line in `unreleased`, tagged `medical_records`, `record_vet_care`
- [x] Commit messages say why
- [x] Claims were measured: the loader output and the browser result were run

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test and smoke-tested — deferred: release manager
- [ ] Timezone behaviour — n/a: nothing here depends on the date
- [ ] Band edges — n/a: no threshold
- [x] Evidence pasted is the tool's output
- [ ] Public pages re-checked — n/a: no public page changed
- [ ] Deploy safety lines — deferred: release manager
- [ ] Migration ordering — n/a: no migration
- [x] Rollback position stated: redeploy the previous commit; no data or schema change. The loader is run from a checkout, so it changes when that checkout pulls

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The Thai wording of the warning reads well | blood test form, Thai |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-31

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Thai wording

Manual verification by: pending: a Thai reader to check the warning's wording

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the plan is linked from the PR
- [ ] Handed to the production release manager — n/a: at release time

Result: pass

Release manager acknowledgement: pending: release time
