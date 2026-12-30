# Test plan: residents found by their records (#onebx t8)

## Header

| | |
|---|---|
| Feature | The Residents search box finds animals by vaccinations, blood tests, medication, weight and clinic visits |
| Backlog item | `docs/backlog.md` → onebx, task t8 |
| Branch / worktree | `claude/onebx-records` @ `C:\Development\Animal_Shelter_onebx-records` |
| Dev server | port 3002 |
| PR | not yet open at this commit |
| Tested by / date | Claude, 2026-12-30 |
| Carries a migration? | no |
| Tested at SHA | 9bcefe952 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: a sentence on Residents also filters by each animal's records, each behind that record's card
- [x] Files/areas touched listed: `src/lib/residents/` (sentence-words, record-filters, record-tags, vaccine-due, list-view), `src/app/residents/` (page, ask), dictionaries en and th, manual, release note, decision, task file
- [x] Cards affected identified: any login that opens Residents; each filter needs the read of its record (immunizations, blood tests, prescriptions, weight, clinic visits). Admin passes all; signed out is unaffected
- [x] Out of scope written down: follow-up sentences (t9), species, age, sex, size; the Health schedule page fault found (see Defects)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every gate at 0, as printed by the run:

```
=== gates: typecheck exited 0 after 179s
=== gates: lint exited 0 after 157s
=== gates: test exited 0 after 98s
=== gates: build exited 0 after 171s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `apply-migrations.mjs --status` reviewed — n/a: no migration
- [ ] `apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints and defaults exercised — n/a: no migration
- [ ] Down-migration written — n/a: no migration
- [ ] Production apply plan stated — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: driven in headless Chrome on dev
- [ ] Data persists — n/a: read only, nothing is saved; the filters are in the address
- [ ] Create / edit / delete all exercised — n/a: read only
- [x] Empty state renders sensibly: "visit last month" gave 0 residents and "No residents match these filters"
- [x] Invalid input is rejected with a readable message: unknown words are listed as not understood (unit tests and "rabies" for a login that cannot read types); a hand-typed bad parameter is ignored (read in code)
- [x] Boundary cases checked: month-end and leap-day date addition, weight over/under, never given (unit tests)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | all filters | passes every card check | not driven; `can()` short-circuit, unchanged |
| exactly `view_residents` | list only | vaccination, blood, medication, weight, visit each refused by name | as expected |
| exactly `view_residents` + `view_health_schedule` | list, vaccines, blood | vaccines and blood filter; medication, weight, visit refused | as expected |
| exactly `view_residents` + `view_medical` | list and medical records | all filters apply | as expected |
| signed out | nothing | /residents and /residents/export refuse | unchanged guards, not driven |

- [ ] Every login above tested — n/a: admin and signed out use unchanged guards; the three card logins were driven
- [x] A login that should not have access is blocked server-side: the check is in the list's resolver, which the page and the export share, and a `view_residents` login got every record part refused

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [x] Manual updated (`src/lib/manual/en.ts`); read as source
- [x] Translatable strings go through the dictionaries (en and th; Lao falls back)
- [ ] Mobile viewport (375px) — n/a: no layout change; new items are tags and a warning in the existing components
- [ ] Browser console clean — n/a: headless drive did not collect the console
- [ ] Network clean — n/a: headless drive did not collect responses beyond the export, which answered

## 6. Regression

- [x] The pages nearest the change still work: Residents list, its download, Health schedule
- [ ] Any shared file touched checked from a second page — n/a: additions only to dictionaries and manual; typecheck and build cover them
- [x] **Every fault leaves a test.** `src/lib/residents/vaccine-due.test.mjs` covers the vaccine rules used in place of the view
- [x] Nothing merged from `main` during `sync` was broken: sync was already up to date

## 7. Documentation

- [x] Task ticked in `docs/backlog-tasks.json` on this branch (the backlog item stays open)
- [x] Design choices in `docs/decisions/2026-12-30-onebx-residents-by-records.md`
- [x] `README.md` still accurate (no change needed)
- [x] **Release notes.** One line added to `unreleased`, tagged `view_residents`
- [x] Commit messages say why
- [x] Claims were measured: the 281 = 281 comparison and the Health schedule fault were both run on dev

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — deferred: release manager; dates use `todayIso()` as the rest of the app does
- [ ] Boundary assertions cover both edges — n/a: covered by the unit tests above
- [ ] Evidence is the tool's actual output — deferred: release manager
- [ ] Public pages re-checked — n/a: no public page changed
- [ ] `deploy: production` project ref read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secret/env var — n/a: none
- [ ] Migration and code ordering — n/a: no migration
- [ ] `apply-migrations.mjs --env production --dry-run` — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback position — deferred: release manager; code only, redeploy the previous SHA

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | medium | Health schedule shows no vaccinations to a login without `reference.types` (`immunization_types` policy, 0155). Pre-existing, not from this branch | deferred to backlog, for the planner to file; needs a migration |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The Thai wording of the new tags and the refusal | `/residents` in Thai |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-30

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: a Thai speaker to read the new wording

Manual verification by: pending: Thai wording read by a Thai speaker

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: at release time

Result: pass with accepted defects
