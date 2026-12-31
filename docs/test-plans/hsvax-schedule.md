# Test plan: hsvax-schedule

## Header

| | |
|---|---|
| Feature | Health schedule shows vaccinations to a login holding only its card |
| Backlog item | `docs/backlog.md` → #hsvax |
| Branch / worktree | `claude/hsvax-schedule` @ `C:\Development\Animal_Shelter_hsvax-schedule` |
| Dev server | port 3003 |
| PR | this branch |
| Tested by / date | Claude, 2026-12-31 |
| Carries a migration? | yes |
| Tested at SHA | aa7a5daea |

## 1. Scope and risk

- [x] One sentence: `vaccination_due` reads vaccine names through `picker_immunization_types`, so the Health schedule card alone gets vaccination rows
- [x] Files: `0677_health_schedule_vaccine_names.sql`, its harness, `src/lib/releases.ts`, two comments in `src/lib/residents/`, backlog, decision
- [x] Cards: `view_health_schedule` (now sees vaccinations); any login with `medical.immunizations` or `reference.types` Read plus `resident.record` gets view rows; Admin unchanged; signed-out public has no grant
- [x] Out of scope: the medications page still reads vaccine types from the table itself

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs`, all four exit 0

```
=== gates: typecheck exited 0 after 156s
=== gates: lint exited 0 after 170s
=== gates: test exited 0 after 182s
=== gates: build exited 0 after 309s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number 0677 is one above the highest on `main` (`check-migration-numbers.mjs`)
- [x] `--status` reviewed
- [x] `--dry-run` reviewed
- [x] Applied to dev
- [x] File is re-runnable (`create or replace view`, `grant`)
- [x] Existing rows still read correctly (1687 rows for the card login on dev)
- [x] Harness `0677_health_schedule_vaccine_names_harness.sql`: card-only login sees vaccination rows, login with neither card sees 0, no other shelter's rows or types, the types table stays closed
- [ ] Down-migration — n/a: restoring the 0600 view definition is a one-statement forward migration, and no data changes
- [x] Production apply plan: apply 0677 to production with the release; no code depends on the order

## 4. Functional checks

- [x] Happy path: Health schedule as `--cards view_health_schedule` shows Rabies, Parvovirus and Heartworm rows
- [ ] Data persists — n/a: read-only page
- [ ] Create / edit / delete — n/a: read-only page
- [ ] Empty state — n/a: unchanged by this PR
- [ ] Invalid input — n/a: no input added
- [ ] Boundary cases — n/a: the view's date logic is unchanged

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | unchanged (outside the card system) | vaccinations shown | not re-driven |
| exactly `view_health_schedule` | Health schedule | vaccinations shown | pass (driven, and harness) |
| residents only (`resident.record`) | view returns nothing | 0 rows | pass (harness) |
| signed out | no grant to anon | refused | unchanged |

- [x] Card logins above tested
- [x] A login without the access gets no rows from the database (harness)

## 5. Cross-cutting

- [ ] Nav entry — n/a: unchanged
- [ ] Manual — n/a: the page already describes vaccinations
- [ ] Translatable strings — n/a: none added
- [ ] Mobile viewport — n/a: no layout change
- [ ] Browser console — n/a: no client code changed
- [ ] Network — n/a: no new requests

## 6. Regression

- [ ] Nearest pages — n/a: the view's only other reader, the medications vaccine section, reads the same columns and was not edited
- [ ] Shared file from a second page — n/a: only comments and a release note in shared code
- [x] Every fault leaves a test: `supabase/harness/0677_health_schedule_vaccine_names_harness.sql`
- [x] Nothing from `main` broken (sync brought nothing in)

## 7. Documentation

- [x] Backlog item ticked, finished story removed from `backlog-tasks.json`
- [x] Decision `docs/decisions/2026-12-31-hsvax-picker-view.md`
- [ ] `README.md` — n/a: nothing there describes this
- [x] **Release notes.** One card-tagged line in `unreleased`
- [x] Commit messages say why
- [x] Claims were measured

## 8. Pre-production gate

- [ ] Tested SHA is tip of `main` at deploy — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour — n/a: date logic unchanged
- [ ] Band edges — n/a: no threshold changed
- [ ] Evidence is tool output — n/a: no results table beyond the gates output
- [ ] Public pages re-checked — n/a: no public page reads this
- [ ] Production project ref read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secrets — n/a: none
- [ ] Migration and reading code in one PR — n/a: the page code is unchanged and works before or after the apply
- [ ] Production dry-run — deferred: release manager
- [ ] Destructive migration backup — n/a: not destructive
- [ ] Apply plan — deferred: release manager
- [ ] Rollback — deferred: release manager

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything verifiable without human eyes was run
- [x] Nothing ticked that was not executed

Automated checks by: Claude  Date: 2026-12-31

### Manual verification

- [ ] The manual list above is empty — n/a: nothing to tick by hand

Manual verification by: n/a: the page was driven headless and nothing needs a person

### Result

- [x] Open defects fixed or accepted
- [ ] Checklist pasted into the PR — n/a: the file is in the PR
- [ ] Handed to the production release manager — pending: at the next release

Result: pass

Release manager acknowledgement: pending: next release
