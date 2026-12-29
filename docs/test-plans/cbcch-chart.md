# Feature test plan

## Header

| | |
|---|---|
| Feature | Blood results over time on each animal's page: table and chart |
| Backlog item | `docs/backlog.md` → #cbcch t5 |
| Branch / worktree | `claude/cbcch-chart` @ `C:\Development\Animal_Shelter_cbcch-chart` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3003` |
| PR | claude/cbcch-chart |
| Tested by / date | Claude, 2026-12-29 |
| Carries a migration? | no |
| Tested at SHA | cb0785708 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: the Blood Tests page of an animal shows its saved values as a column per test date, 15 standard first, the rest under More, with a chart per value and its normal range shaded
- [x] Files/areas touched listed: `src/components/BloodTrends.tsx`, `BloodTrendChart.tsx`, `src/lib/medical/blood-trends.ts`, the blood-tests resident section, en/th/lo strings, the manual, release notes, backlog tasks
- [x] Cards affected identified: any card holding `medical.blood_tests` (view_medical, medical_records, record_vet_care, medical_triage, view_health_schedule); Admin sees it; the signed-out public does not reach the page
- [x] Out of scope written down: converting units between percentage and count, editing saved values, the archived record, past reports (t6)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every gate `0`:

```
=== gates: typecheck exited 0 after 12s
=== gates: lint exited 0 after 106s
=== gates: test exited 0 after 96s
=== gates: build exited 0 after 76s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration; reads the existing blood_test_values table (0657)

## 4. Functional checks

- [x] Happy path works end to end (headless Chrome on dev, four CBC tests on one animal, chart opened)
- [x] Data persists — the values were inserted into dev and read back on fresh page loads
- [ ] Create / edit / delete — n/a: read only, the feature writes nothing
- [x] Empty state renders sensibly: with no saved values the section is not drawn and the existing list shows as before (by the `dates.length === 0` return, unit tested for values of other tests)
- [ ] Invalid input — n/a: no input
- [x] Boundary cases: text results, a missing value, two units, a range that differs between reports (unit tests and the proof data)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | the page | table shown | by the Admin short-circuit in `can()`, not driven |
| exactly `medical_records` | the page | table and chart | pass |
| exactly `view_residents` | `/no-access` | refused | pass |
| signed out | sign-in | refused | unchanged page guard, not driven |

- [x] Card logins above driven; admin and signed out rest on the unchanged `requireFullResident` guard and `can()`
- [x] A login without the read is blocked server-side (`view_residents` hitting the URL lands on `/no-access`)

## 5. Cross-cutting

- [ ] Nav entry — n/a: no new page
- [x] Manual updated (`src/lib/manual/en.ts`, Logging a blood test)
- [x] Translatable strings go through the dictionaries: English, Thai, Lao (Lao is a machine draft like the rest)
- [x] Mobile viewport (375px): the page does not overflow; the table scrolls sideways (592px inside 293px)
- [x] Browser console: only 404s from `/api/pi-status`, which dev does not have
- [x] Network clean apart from the same `/api/pi-status` 404

## 6. Regression

- [x] The Blood Tests list below the table still renders on the same page
- [x] Shared files (dictionaries, manual, releases) are covered by the test and build gates, and the Thai page was loaded
- [ ] Every fault leaves a test — n/a: a new feature, no fault fixed; `src/lib/medical/blood-trends.test.mjs` covers the arranging
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog task t5 ticked in `docs/backlog-tasks.json` (the story stays open for t6 and t7)
- [x] Design choices in `docs/decisions/2026-12-29-blood-results-table-and-chart.md`
- [x] `README.md` still accurate
- [x] **Release notes.** One line in `unreleased`, tagged to the cards that open an animal's blood tests
- [x] Commit messages say why, not just what
- [x] Claims in commit messages and decisions were measured

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test.lannacare.org — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: dates are stored calendar dates; nothing derives "today"
- [ ] Boundary or banding change — n/a: the out-of-range rule is the existing `rangeFlag`
- [x] Evidence pasted is the tool's output
- [ ] Public pages re-checked — n/a: no public page changes
- [ ] Deploy target line read — deferred: release manager
- [ ] strip-baked-env line seen — deferred: release manager
- [ ] New secrets — n/a: none
- [ ] Migration ordering — n/a: no migration
- [ ] Rollback — n/a: code only; redeploy the previous ref

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Reads well on a real phone, with a real animal's results | an animal's Blood Tests page |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-29

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: a look on a real phone

Manual verification by: pending: a look on a real phone

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: merge

Result: pass
