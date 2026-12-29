# Feature test plan

## Header

| | |
|---|---|
| Feature | Receipt search test with a local model reading 60 photos |
| Backlog item | `docs/backlog.md` → #rcsim t3 step 2 |
| Branch / worktree | `claude/rcsim-model` @ `C:\Development\Animal_Shelter_rcsim-model` |
| Dev server | not started: no screen changes |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-29 |
| Carries a migration? | no |
| Tested at SHA | 347110e00 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed: `scripts/read-receipts-local.mjs`, `scripts/lib/receipt-test.mjs`, `scripts/receipt-search-test.test.mjs`, docs
- [x] Cards affected identified: none; no app code, page or access rule changes
- [x] Out of scope: the other 140 receipts, other model settings or models, any screen

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` four exit codes all 0

```
=== gates: typecheck exited 0 after 9s
=== gates: lint exited 0 after 92s
=== gates: test exited 0 after 84s
=== gates: build exited 0 after 59s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] All of section 3 — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: 60 picked, read by the model, scored; step 1 scored on the same 60
- [x] Data persists: the readings file was written after every receipt and a restarted run kept what was done
- [ ] Create / edit / delete all exercised — n/a: nothing is written to any database
- [ ] Empty state renders sensibly — n/a: no UI surface
- [ ] Invalid input is rejected with a readable message — n/a: a script run by hand on files it made
- [x] Boundary cases checked: a reply aborted for repeating, and one cut at the token limit, both kept and counted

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
- [x] Every fault leaves a test: no app fault fixed; `scripts/receipt-search-test.test.mjs` covers the proportional pick
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` — n/a: the item stays open for t4 to t6; t3 is done in docs/backlog-tasks.json after Lutan chose to stop at 60 (2026-12-29)
- [x] Non-obvious design choices added as `docs/decisions/2026-12-29-receipt-search-model-test.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: a test script and its record; no screen changes
- [x] Commit messages say why, not just what
- [x] Claims in commit messages and decisions were measured: figures are the run's own output

## 8. Pre-production gate

- [ ] Tested build and deploy checks — n/a: nothing here is deployed; the scripts run from a checkout
- [ ] Migration ordering — n/a: no migration
- [ ] Rollback position stated — n/a: no deploy and no data written

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | none | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-29

### Manual verification

- [ ] The manual list above is empty — n/a: nothing for a person to look at

Manual verification by: n/a: no screen changes

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: nothing to deploy

Result: pass

Release manager acknowledgement: n/a: nothing to deploy
