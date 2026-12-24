# Feature test plan — expenses-row-cap

## Header

| | |
|---|---|
| Feature | The Expenses page reads every row of its three reports instead of the first 1,000 |
| Backlog item | #exrcp t1 |
| Branch / worktree | `claude/expenses-row-cap` @ `C:\Development\Animal_Shelter_expenses-row-cap` |
| Dev server | port 3010 |
| PR | opened from this branch |
| Tested by / date | Claude (expenses-row-cap stream) / 2026-12-24 |
| Carries a migration? | no |
| Tested at SHA | `f12caa238` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the item asked for — the page pages through expense_report, expense_less_precise and expense_month_only
- [x] Files/areas touched listed — `src/app/management/expenses/page.tsx`, `src/lib/bills/export.ts`, a unit test, release note, decision file, backlog
- [x] Cards affected identified — `view_expenses` (and any card bundling reports.expenses read); no access change
- [x] Out of scope written down — no SQL change; the export and tax pack already paged

## 2. Automated gates

- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 157s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 350s
=== gates: test — npm test
=== gates: test exited 0 after 156s
=== gates: build — npm run build
=== gates: build exited 0 after 326s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit
- [x] New test `src/lib/bills/all-rows.test.mjs` proves 2,500 rows are all read and summed

## 3. Schema and data — *skip if no migration*

- [ ] Migration — n/a: none

## 4. Functional checks

- [x] Signed in on dev with exactly the view_expenses card in headless Chrome: the 2026 total reads ฿899,993, which includes one ฿333 month-only bill; without it ฿899,660, matching the explorer's ฿899,660.16 (before the fix the page showed ฿860,628)
- [ ] Create / edit / delete — n/a: read-only page
- [ ] Invalid input — n/a: no input changed; a failed read still shows the page's failure notice through allRowsResult

## 5. Cross-cutting

- [ ] Nav, manual, translations, mobile — n/a: no new text or layout

## 6. Regression

- [x] The page nearest the change, the 2025 view, still loads and says no bills were filed

## 7. Documentation

- [x] Backlog item #exrcp ticked and its tasks removed
- [x] Decision file `docs/decisions/2026-12-24-expenses-page-reads-every-row.md`
- [x] **Release notes.** — one line added to `unreleased`
- [x] Commit messages say why, not just what

## 8. Pre-production gate

- [ ] Deployed and verified — deferred: release manager

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | high | Expenses total short by ฿39,032 on dev (1,000-row cap) | fixed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Expenses total equals the explorer's for the year | production, after release |

## Sign-off

- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (expenses-row-cap stream)  Date: 2026-12-24

Manual verification by: pending: the row above, on production

### Result

Result: pass
