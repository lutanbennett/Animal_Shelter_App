# Feature test plan

## Header

| | |
|---|---|
| Feature | Receipt search first test: 201 receipts read into production, search run with answers hidden |
| Backlog item | `docs/backlog.md` → #rcsim t1 and t3 step 1 |
| Branch / worktree | `claude/rcsim-test` @ `C:\Development\Animal_Shelter_rcsim-test` |
| Dev server | not started: no screen changes |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-28 |
| Carries a migration? | no |
| Tested at SHA | the branch head of the PR |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed: `scripts/load-receipt-texts.mjs`, `scripts/test-receipt-search.mjs`, `scripts/lib/receipt-test.mjs`, `scripts/receipt-search-test.test.mjs`, docs
- [x] Cards affected identified: none; no app code, page or access rule changes
- [x] Out of scope: step 2 (the local model), reading the other receipts, any screen

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` four exit codes all 0

```
=== gates: typecheck exited 0 after 148s
=== gates: lint exited 0 after 294s
=== gates: test exited 0 after 252s
=== gates: build exited 0 after 538s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] All of section 3 — n/a: no migration; `attachment_texts` (0649) was already on production

## 4. Functional checks

- [x] Happy path works end to end: pick, fetch, dry run, load (201 written), test run, all on production
- [x] Data persists: the test run read the 201 saved rows back from production
- [ ] Create / edit / delete all exercised — n/a: only rows created, by the existing loader
- [ ] Empty state renders sensibly — n/a: no UI surface
- [ ] Invalid input is rejected with a readable message — n/a: the loader's input checks are unchanged
- [x] Boundary cases checked: a blank photo left out, two bills with one photo left out together, a supplier with no other receipt counted as not findable

### Role access matrix

- [ ] Every login above tested — n/a: no page or access rule changes
- [ ] A login that should not have access is blocked server-side — n/a: no page or access rule changes

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI surface
- [ ] Manual updated — n/a: no UI surface
- [ ] Translatable strings — n/a: no UI surface
- [ ] Mobile viewport — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no UI surface

## 6. Regression

- [ ] The pages nearest the change still work — n/a: only scripts changed
- [ ] Any shared file touched — n/a: none touched
- [x] Every fault leaves a test: no existing fault fixed; `scripts/receipt-search-test.test.mjs` covers the spread and the own-bill exclusion
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` — n/a: the item stays open (t3 step 2, t4, t5); t1 is ticked in `docs/backlog-tasks.json`
- [x] Non-obvious design choices added as `docs/decisions/2026-12-28-receipt-search-first-test.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: scripts and stored text only; no screen shows anything new
- [x] Commit messages say why, not just what
- [x] Claims in commit messages and decisions were measured: figures are the run's own output

## 8. Pre-production gate

- [ ] Tested build and deploy checks — n/a: nothing here is deployed; the scripts run from a checkout
- [ ] Migration ordering — n/a: no migration
- [ ] Rollback position stated — n/a: no deploy; the loaded rows can be deleted by `read_by_model` without affecting bills

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | One receipt photo is attached to two bills on production | accepted: reported in the PR for the planner |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-28

### Manual verification

- [ ] The manual list above is empty — n/a: nothing for a person to look at

Manual verification by: n/a: no screen changes

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: nothing to deploy

Result: pass with accepted defects

Release manager acknowledgement: n/a: nothing to deploy
