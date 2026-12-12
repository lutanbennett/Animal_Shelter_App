# Test plan: a clinic visit may have no clinic (#cvopt, app)

## Header

| | |
|---|---|
| Feature | Optional clinic and a "Done at the shelter" tick on clinic visits |
| Backlog item | `docs/backlog.md` → #cvopt (on the backlog branch) |
| Branch / worktree | `claude/clinic-optional-on-visit` @ `C:\Development\Animal_Shelter_clinic-optional-on-visit` |
| Dev server | `http://localhost:3008` |
| PR | see the PR this file arrives in |
| Tested by / date | Claude, 2026-12-12 |
| Carries a migration? | no (0524 merged in #2319) |
| Tested at SHA | 2afa91d8d |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files listed: the two visit forms and actions, visit page, resident tab, clinic hub, upcoming visits, calendar sync, both dictionaries, release note
- [x] Cards affected: whoever books or edits visits and reads them; no access rule changes
- [x] Out of scope: a richer place on a visit (#orgcl), the assistant's booking (still requires a clinic), production's 22 visits

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` four gates all 0

```
=== gates: typecheck exited 0 after 57s
=== gates: lint exited 0 after 115s
=== gates: test exited 0 after 70s
=== gates: build exited 0 after 144s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number — n/a: no migration in this PR
- [ ] Status reviewed — n/a: no migration
- [ ] Dry run — n/a: no migration
- [ ] Applied to dev — n/a: done in #2319
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows — n/a: checked in #2319
- [ ] Constraints harness — n/a: done in #2319
- [ ] Down-migration — n/a: no migration
- [x] Production apply plan: 0524 before this is deployed

## 4. Functional checks

- [x] Happy path works end to end (driven in headless Chrome)
- [x] Data persists (rows read back from the database, pages reloaded)
- [x] Create and edit exercised; there is no delete in this change
- [ ] Empty state — n/a: no new list
- [x] Invalid input is rejected with a readable message: blank and unticked, on booking and on edit
- [x] Boundary cases: all four combinations

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| management login (transient context) | booking, edit, visit, resident tab, hub, upcoming | works | worked |

- [ ] Every login above tested — n/a: no access rule changed
- [ ] A login that should not have access is blocked — n/a: permission checks untouched

## 5. Cross-cutting

- [ ] Nav entry — n/a: none
- [ ] Manual — n/a: no manual topic changed
- [x] Translatable strings are in both dictionaries (Thai not read by a Thai speaker)
- [x] Mobile viewport 375px: no overflow on the edit form
- [x] Browser console clean
- [ ] Network clean — n/a: not captured separately; console had no errors

## 6. Regression

- [x] Clinic-named visits still read and save (clinic only, and clinic with tick)
- [x] Clinic hub and upcoming visits loaded
- [ ] Nothing from main broken — n/a: main had only #2319 itself

## 7. Documentation

- [ ] Backlog item ticked — n/a: #cvopt is not on main yet; the planner ticks its first three tasks after the backlog sync
- [x] Decision file (in #2319)
- [x] `README.md` still accurate
- [x] **Release notes.** A line added to `unreleased`
- [x] Commit messages say why
- [x] Claims were measured

## 8. Pre-production gate

- [ ] Tested SHA is the tip of main — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested — deferred: release manager
- [ ] Timezone behaviour — n/a: none changed
- [ ] Boundary assertions — n/a: no date logic changed
- [ ] Evidence is real output — n/a: see section 2
- [ ] Public pages — n/a: none touched
- [ ] Production ref line — deferred: release manager
- [ ] strip-baked-env — deferred: release manager
- [ ] New secrets — n/a: none
- [x] Migration is a separate, earlier PR; apply production first
- [ ] Production dry-run — deferred: release manager
- [ ] Production backup — n/a: no migration here
- [x] Apply plan stated (section 3)
- [x] Rollback: redeploy the previous build; the column is safe to leave, but the old edit form requires a clinic on a clinic-less visit

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | Without the doctor-list permission the doctor box offers only "none" when there is no clinic, so a visiting vet cannot be named there | accepted, for the planner |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The calendar entry for a visit with no clinic is titled "Shelter - name" (dev visits stayed "not in the shelter calendar yet", so it was not seen) | a calendar-connected shelter |
| 2 | The Thai wording | the booking form in Thai |

## Sign-off

- [x] Everything verifiable without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-12

- [ ] The manual list above is empty — pending: two items above

Manual verification by: pending: calendar entry and Thai wording

### Result

- [x] Open defects are fixed or accepted above
- [ ] Checklist pasted into the PR — n/a: linked in the PR body
- [ ] Handed to the release manager — pending: the release

Result: pass with accepted defects

Release manager acknowledgement: pending: the release
