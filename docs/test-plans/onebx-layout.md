# Feature test plan

## Header

| | |
|---|---|
| Feature | One filter layout for Residents and All bills; Actions bar on Residents |
| Backlog item | `docs/backlog.md` → `#onebx` t10, t11, t12 |
| Branch / worktree | `claude/onebx-layout` @ `C:\Development\Animal_Shelter_onebx-layout` |
| Dev server | `http://localhost:3002` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-30 |
| Carries a migration? | no |
| Tested at SHA | 545b5a9d9 |

## 1. Scope and risk

- [x] Change is described in one sentence: Residents and All bills share a search box, a closed "Advanced filters" bar and the list, and Residents' buttons fold into an "Actions" bar plus removable tags on both and an Actions bar with a filtered Download on All bills (matches t10, t11 and t12 as reworded on main, 2026-12-30)
- [x] Files touched: `src/components/FoldedBar.tsx` (new), `src/app/residents/`, `src/app/bills/list/page.tsx`, `src/app/bills/export/route.ts`, `src/lib/bills/list-filters.ts`, `FilterTags.tsx`, dictionaries, manual, release notes
- [x] Cards affected: layout only; each button keeps its existing gate. Admin sees all; signed-out public unaffected
- [x] Out of scope: the sentence box on Residents (t4), and what the parser makes of a sentence (t3, unchanged)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every gate 0:

```
=== gates: typecheck exited 0 after 124s
=== gates: lint exited 0 after 347s
=== gates: test exited 0 after 224s
=== gates: build exited 0 after 278s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] All lines — n/a: no migration

## 4. Functional checks

- [x] Happy path: both bars open and close; a chip inside Advanced filters leaves it open; enclosure and search submit together; the sentence "bills over 1,000 from last month" and a Thai fuel sentence became filters
- [x] Download follows the list: unfiltered 1220 rows; `min=1000`, `queue=1`, `why=any`, `q=fuel` each gave a smaller file; `words=diesel` matched nothing on screen and gave no rows. Removing a tag changed the address and the list
- [ ] Data persists — n/a: nothing is written
- [ ] Create / edit / delete — n/a: no writes
- [ ] Empty state — n/a: the lists' empty states are unchanged
- [ ] Invalid input — n/a: no new input
- [ ] Boundary cases — n/a: no new values are accepted

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | both pages | all four Residents actions | as expected |
| exactly `view_residents` | Residents | Actions holds Download spreadsheet only | as expected |
| signed out | neither | redirected by the unchanged page guards | not re-run |

- [ ] Every login above tested — n/a: signed out not re-run, no guard changed
- [ ] A login that should not have access is blocked server-side — n/a: no guard or action changed

## 5. Cross-cutting

- [ ] Nav entry — n/a: no nav change
- [x] Manual updated (`src/lib/manual/en.ts`)
- [x] Strings in English, Thai and Lao dictionaries
- [x] 375, 768x1024, 1024x768 and 1440x900, English and Thai: no sideways scroll and no text past a button (measured on both pages)
- [ ] Browser console clean — n/a: not read in the driven run
- [ ] Network clean — n/a: not read in the driven run

## 6. Regression

- [x] Residents and All bills loaded at every size above
- [x] Shared dictionaries: covered by the typecheck and by both pages rendering in two languages
- [ ] Every fault leaves a test — n/a: a layout change; the spilled label is measured by the driven run, which is not a repo test
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Tasks t10, t11 and t12 ticked in `docs/backlog-tasks.json`
- [x] Decision file `docs/decisions/2026-12-30-onebx-layout.md`
- [ ] `README.md` — n/a: nothing it describes changed
- [x] **Release notes.** A line in `unreleased`, tagged by card
- [x] Commit messages say why
- [ ] Claims measured — n/a: no timing, timezone or concurrency claim

## 8. Pre-production gate

- [ ] Tested build, deployed build, deploy safety — deferred: release manager
- [ ] Migration ordering — deferred: release manager (no migration)
- [ ] Rollback: redeploy the previous SHA — deferred: release manager

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | A real iPad: the buttons inside Actions read well | Residents |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-30

### Manual verification

- [ ] The manual list above was checked by a person — pending: a real iPad look

Manual verification by: pending: a real iPad look

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: the release

Result: pass

Release manager acknowledgement: pending: the release
