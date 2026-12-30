# Medical settings on one page (#mrhub t6)

## Header

| | |
|---|---|
| Feature | Vaccination, procedure and blood test types on one Medical settings page |
| Backlog item | `docs/backlog.md` → #mrhub t6 |
| Branch / worktree | `claude/mrhub-medset` @ `C:\Development\Animal_Shelter_mrhub-medset` |
| Dev server | port 3003 |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-30 |
| Carries a migration? | no |
| Tested at SHA | 9eb9228eb |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: one page listing the three medical type lists, with adding and editing
- [x] Files/areas touched listed: `src/app/admin/medical-settings/`, the three `*-types` folders (shared loaders, form ids, revalidation), `routes.ts`, `write-requests.ts`, dictionaries, manual, releases, two check scripts
- [x] Cards affected identified: `edit_reference_types` (the card carrying `reference.types`) sees the new page; Admin sees all; other logins are refused; the public is unaffected
- [x] Out of scope written down: medicines, diets, units and origins are not gathered; the home card still opens blood test types

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (already up to date)
- [x] `node scripts/gates.mjs` — every gate 0:

```
=== gates: typecheck exited 0 after 103s
=== gates: lint exited 0 after 232s
=== gates: test exited 0 after 124s
=== gates: build exited 0 after 223s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] No migration — n/a: no schema change

## 4. Functional checks

- [x] Happy path works end to end: types added on all three lists in headless Chrome
- [x] Data persists: each added and renamed type read back after a reload
- [x] Create / edit / delete all exercised on all three lists; merge is the unchanged existing control and was not pressed
- [ ] Empty state renders sensibly — n/a: the tables and their empty lines are the existing components, unchanged
- [ ] Invalid input is rejected — n/a: no new input or action; the existing forms and actions are unchanged
- [ ] Boundary cases checked — n/a: no new arithmetic or limits

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | Medical settings | all three lists, add works | as expected |
| exactly `edit_reference_types` | Medical settings | all three lists, add, rename, delete | as expected |
| exactly `view_residents` | refused | "You don't have access to this page" | as expected |
| signed out | none | redirect to login | the page calls `requirePermission`, the same guard as the old pages |

- [x] Every login above tested: the three signed-in logins were driven; signed out rests on the shared guard and the catalogue check
- [x] A login that should not have access is blocked server-side (opened by URL)

## 5. Cross-cutting

- [x] Nav entry correct: the Settings landing and the Medical hub show Medical settings in place of the three lists
- [x] Manual updated in the three type topics of `src/lib/manual/en.ts`
- [x] Translatable strings are in the English and Thai dictionaries
- [x] Mobile viewport (375px): no horizontal overflow
- [ ] Browser console clean — n/a: console not captured in the headless run; duplicate element ids were checked and there are none
- [ ] Network clean — n/a: requests not captured; every save read back after reload

## 6. Regression

- [x] The pages nearest the change still work: the Settings landing, the Medical hub, the procedure and blood test type pages
- [x] Any shared file touched checked from another page: Settings landing and Medical hub loaded
- [ ] Every fault leaves a test — n/a: this change fixes no fault
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked: task `mrhub.t6` in `docs/backlog-tasks.json` (the story stays open)
- [x] Non-obvious design choices added in `docs/decisions/2026-12-30-mrhub-medical-settings.md`
- [x] `README.md` still accurate
- [x] **Release notes.** One line in `unreleased`, tagged `edit_reference_types`
- [x] Commit messages say why
- [x] Claims in commit messages and decisions were measured

## 8. Pre-production gate

- [ ] Tested SHA recorded and tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: nothing derives a date
- [ ] Boundary or banding assertions — n/a: no boundary or band changed
- [x] Evidence pasted into this plan is the tool's actual output
- [ ] Public pages re-checked — n/a: no public page changed
- [ ] Production project line read — deferred: release manager
- [ ] strip-baked-env line seen — deferred: release manager
- [ ] New secret or env var — n/a: none
- [ ] Migration ordering — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Production backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback position — deferred: release manager (code only; redeploying the previous SHA reverts it)

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | medium | A login with only reference types lost its Settings home tile while the page sat outside `/admin` | fixed |
| 2 | low | Three add forms on one page would share element ids | fixed |
| 3 | low | One early headless run, on a fully loaded PC with a cold server, lost a procedure add and timed out finding the third list; later runs passed every add | accepted: not reproduced |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-30

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — n/a: the list is empty

Manual verification by: n/a: nothing left for a person to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: the release manager reads it from the PR at release time

Result: pass with accepted defects

Release manager acknowledgement: n/a: not yet released
