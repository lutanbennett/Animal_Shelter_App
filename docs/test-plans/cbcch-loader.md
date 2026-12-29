# Test plan: cbcch-loader

| | |
|---|---|
| Feature | The blood work loader saves every printed CBC value |
| Backlog item | `docs/backlog.md` → #cbcch t4 |
| Branch / worktree | `claude/cbcch-loader` @ `C:\Development\Animal_Shelter_cbcch-loader` |
| Dev server | not needed: a command-line script, no page |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-29 |
| Carries a migration? | no |
| Tested at SHA | e17c90a3b |

## 1. Scope and risk

- [x] One sentence: every value printed on a report is written to `blood_test_values`, marked extracted, as #cbcch t4 asks
- [x] Touched: `scripts/upload-blood-work.mjs`, `src/lib/blood-values/`, the upload-blood-work skill notes, docs
- [x] Cards: none changed; the script writes through the Management API, and the table is read under `medical.blood_tests` as before
- [x] Out of scope: the form (t3), charts (t5), filling in past reports (t6), the resident record archive, production loads

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync`: already up to date with `origin/main`
- [x] `node scripts/gates.mjs`, four gates all 0:

```
=== gates: typecheck exited 0 after 86s
=== gates: lint exited 0 after 209s
=== gates: test exited 0 after 171s
=== gates: build exited 0 after 453s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path on dev: a made-up CBC of 20 lines on fixture R-ADUPD, dry run then apply, 20 rows read back with units, ranges, `<`, text and blank values
- [x] Persists: read back by a separate query
- [x] Loading the same report again is refused and writes nothing: still 1 test and 20 values
- [x] A value marked typed (on a test with no file, as a bill leaves it) stayed 99 when the report printed 44; the other line was added
- [ ] Empty state — n/a: no screen
- [x] Invalid input: unit tests cover a line with no name and the same line twice; the script refuses both before writing
- [x] Boundaries in unit tests: thousands commas, a comma decimal left as text, "<0.1", blank value, Thai-only name
- [ ] Role access matrix — n/a: no page or server action; access rules of the table unchanged

## 5. Cross-cutting

- [ ] Nav, manual, translations, mobile, console, network — n/a: no UI

## 6. Regression

- [x] Existing blood work, lab read and Drive tests pass; a load on a bill-made test still attaches to it
- [ ] Shared files on a second page — n/a: no shared UI file
- [ ] Every fault leaves a test — n/a: a new feature, no fault fixed (new tests: `src/lib/blood-values/analytes.test.mjs`)
- [x] Nothing from `main` to break: nothing was merged in

## 7. Documentation

- [x] #cbcch t4 ticked in `docs/backlog-tasks.json`
- [x] Decision: `docs/decisions/2026-12-29-loader-saves-every-cbc-value.md`
- [x] README still accurate
- [ ] **Release notes.** — n/a: nothing in the app shows these values until the form (t3) or charts (t5)
- [x] Commit messages say why
- [x] Claims were measured by the runs above

## 8. Pre-production gate

- [ ] Deploy checks — n/a: nothing deploys; the script runs from the main checkout
- [ ] Production has migration 0657 — deferred: release manager (the script needs the table before its next live load)

## Defects found

| # | Severity | What | Status |
|---|---|---|---|

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

- [x] Everything that could be verified without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-29

- [x] The manual list above is empty

Manual verification by: n/a: a command-line script, nothing to look at

- [x] No open defects
- [ ] Checklist pasted into the PR — n/a: linked in the PR body
- [ ] Handed to the production release manager — n/a: read at release time

Result: pass
