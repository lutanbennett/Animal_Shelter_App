# Page check: resident Prescriptions and Procedures

## Header

| | |
|---|---|
| Feature | Review of `/residents/[id]/prescriptions` and `/residents/[id]/procedures` with Lutan. Builds nothing. |
| Backlog item | `docs/backlog.md` → #pgchk t20 |
| Branch / worktree | `claude/pgchk-prescriptions` @ `C:\Development\Animal_Shelter_pgchk-prescriptions` |
| Dev server | `http://localhost:3001` |
| PR | opened after this file |
| Tested by / date | Claude, 2027-01-02 |
| Carries a migration? | no |
| Tested at SHA | d7309104d (pages and sizing); the released test build (timings) |

## 1. Scope and risk

- [x] Change is described in one sentence: a result file for the two pages, this plan, and the tick on #pgchk t20
- [x] Files/areas touched listed: `docs/page-checks/`, `docs/test-plans/`, `docs/backlog-tasks.json`
- [x] Cards affected identified: none change; the pages were looked at with `view_medical`, `view_residents`, `medical_records` and a throwaway Admin
- [x] Out of scope written down: every change Lutan agreed is filed on #pgfx4 and not built here

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [ ] `node scripts/gates.mjs` with all four gates at 0 — n/a: only documents changed, so the script skipped all four:
  ```
  === gates: typecheck SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
  === gates: lint SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
  === gates: test SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
  === gates: build SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
  gates: typecheck=skipped lint=skipped test=skipped build=skipped
  ```

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [ ] Happy path, persistence, create/edit/delete, empty state, invalid input, boundaries — n/a: nothing was built; no record was changed

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | both pages | every control drawn | as expected |
| exactly `view_medical` | both pages | read only, no action controls | as expected |
| exactly `view_residents` | neither | no-access page | as expected |
| signed out | not tried | n/a | not tried: no app code changed |

- [x] Every card login above tested
- [x] A login that should not have access is blocked server-side (`view_residents`, by address)

## 5. Cross-cutting

- [ ] Nav, manual, translations — n/a: no app code changed
- [x] Mobile and other widths (375, 768, 1024, 1440), English and Thai: no sideways scroll
- [ ] Browser console and network — n/a: no app code changed

## 6. Regression

- [ ] Nearby pages and shared files — n/a: no app code changed
- [ ] **Every fault leaves a test.** — n/a: no fault fixed

## 7. Documentation

- [x] Backlog task ticked on this branch (`docs/backlog-tasks.json`, #pgchk t20)
- [ ] Decision file — n/a: no design choice made
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: review only, nothing a user would see changed
- [x] Commit messages say why
- [x] Claims were measured, not reasoned

## 8. Pre-production gate

- [ ] Deploy checks — n/a: documents only, nothing to deploy

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | A file on a procedure cannot be removed on an iPad | deferred to backlog, #pgfx4 t4 |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2027-01-02

### Manual verification

- [ ] The manual list above is empty — n/a: nothing was built, so there is nothing further for a person to check

Manual verification by: n/a: review only; Lutan's answers on the screens are recorded in the result file

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the file is in the PR
- [ ] Handed to the production release manager — n/a: nothing to deploy

Result: pass

Release manager acknowledgement: n/a  Date: 2027-01-02
