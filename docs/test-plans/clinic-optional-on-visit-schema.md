# Test plan: clinic visit on_site column (#cvopt, schema)

## Header

| | |
|---|---|
| Feature | A clinic visit may have no clinic; `on_site` column, constraint, `p_on_site` on the booking function |
| Backlog item | `docs/backlog.md` → #cvopt |
| Branch / worktree | `claude/clinic-optional-on-visit-schema` @ `C:\Development\Animal_Shelter_clinic-optional-on-visit` |
| Dev server | n/a, no screen changes |
| PR | see the PR this file arrives in |
| Tested by / date | Claude, 2026-12-12 |
| Carries a migration? | yes |
| Tested at SHA | c858f0273 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed: `supabase/migrations/0524_clinic_visit_on_site.sql`, three check harnesses in `scripts/`, a decision file
- [x] Cards affected identified: none change; the booking function stays security invoker
- [x] Out of scope written down: the screens (second PR), any richer place on a visit (#orgcl), production's 22 visits

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` four gates all 0

```
=== gates: typecheck exited 0 after 54s
=== gates: lint exited 0 after 117s
=== gates: test exited 0 after 63s
=== gates: build exited 0 after 110s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main`
- [x] `apply-migrations.mjs --status` reviewed before applying
- [x] `--dry-run` reviewed (failed twice first: rows with neither, then ok)
- [x] Applied to dev and recorded in `schema_migrations`
- [x] File is re-runnable
- [x] Existing rows still read correctly: all 28 dev visits have no clinic and are now marked on site (24 sample rows by the migration, 4 test fixtures by hand with Lutan's approval)
- [x] Constraints exercised in `begin; … rollback;`: a row with neither is refused by insert and by the booking function; the tick alone is accepted with the doctor name kept; a clinic alone (the old call) stores on_site false; clinic plus tick is accepted
- [ ] Down-migration — n/a: undo is drop constraint, drop column, recreate the 0172 function
- [x] Production apply plan: `node scripts/apply-migrations.mjs --env production`, BEFORE deploying the app half. If production holds a clinic-less visit that is not a registered sample row, it fails and keeps nothing

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no screen in this PR
- [ ] Data persists — n/a: no screen in this PR
- [ ] Create / edit / delete — n/a: no screen in this PR
- [ ] Empty state — n/a: no screen in this PR
- [x] Invalid input is rejected (the constraint)
- [ ] Boundary cases — n/a: a boolean and a null check, covered in section 3
- [ ] Every login above tested — n/a: no access rule or screen changes
- [ ] A login that should not have access is blocked — n/a: policies untouched

## 5. Cross-cutting

- [ ] Nav entry — n/a: none
- [ ] Manual — n/a: no screen in this PR
- [ ] Translatable strings — n/a: none
- [ ] Mobile viewport — n/a: no screen
- [ ] Console — n/a: no screen
- [ ] Network — n/a: no screen

## 6. Regression

- [ ] Nearest pages — n/a: no code under src changed; the old booking call shape was proven in section 3
- [ ] Shared files — n/a: none touched
- [ ] Nothing from main broken — n/a: main had nothing new

## 7. Documentation

- [ ] Backlog item ticked — n/a: ticked in the app PR
- [x] Decision file added
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: nothing a user sees until the app PR
- [x] Commit messages say why
- [x] Claims were measured

## 8. Pre-production gate

- [ ] Tested SHA is the tip of main — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested — deferred: release manager
- [ ] Timezone behaviour — n/a: none
- [ ] Boundary assertions — n/a: none
- [ ] Evidence is real output — n/a: see section 2
- [ ] Public pages — n/a: none touched
- [ ] Production ref line — deferred: release manager
- [ ] strip-baked-env — deferred: release manager
- [ ] New secrets — n/a: none
- [x] Migration and code that reads it are in separate PRs; apply production first
- [ ] Production dry-run — deferred: release manager
- [ ] Production backup — n/a: additive column, a backfill of sample rows only
- [x] Apply plan stated (section 3)
- [x] Rollback: the column is additive and safe to leave; the old app keeps working

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | medium | check-audit-undo, check-prescription-visit-not-future and check-weight-one-per-day already fail on main (no shelter in the harness), so their edited lines are unrun | accepted, for the planner |

## Left for manual verification

None.

## Sign-off

- [x] Everything verifiable without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-12

- [ ] The manual list above is empty — n/a: nothing to look at

Manual verification by: n/a: no screen in this PR

### Result

- [x] Open defects are fixed or accepted above
- [ ] Checklist pasted into the PR — n/a: linked in the PR body
- [ ] Handed to the release manager — pending: the release

Result: pass with accepted defects

Release manager acknowledgement: pending: the release
