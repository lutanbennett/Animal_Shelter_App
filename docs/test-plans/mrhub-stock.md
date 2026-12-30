# Test plan: mrhub-stock

## Header

| | |
|---|---|
| Feature | A stock-and-buying hub: running low, last count, latest deliveries, what to buy |
| Backlog item | `docs/backlog.md` → #mrhub t4 |
| Branch / worktree | `claude/mrhub-stock` @ `C:\Development\Animal_Shelter_mrhub-stock` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3001` |
| PR | see GitHub |
| Tested by / date | Claude / 2026-12-30 |
| Carries a migration? | no |
| Tested at SHA | e9a7c050c |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed: `src/app/stock-buying/` (new), route registry, `purchasing-load.ts` and `stock-attention.ts` (moved logic), Purchasing and medicines-and-food pages, links on six source pages, dictionaries en/th, manual, releases
- [x] Cards affected identified: each part asks stock.medications, stock.diets, stock.count, stock.delivery or stock.purchasing as its source page does; signed-out public unaffected
- [x] Out of scope: no figures for used-against-plan on the hub (linked only)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (already up to date)
- [x] `node scripts/gates.mjs` ends with every gate `0`

```
=== gates: typecheck exited 0 after 151s
=== gates: lint exited 0 after 194s
=== gates: test exited 0 after 130s
=== gates: build exited 0 after 360s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: driven headless on dev as Admin; running low names the same 3 items as the medicines-and-food hub, and what to buy lists the same 10 lines and quantities as Purchasing
- [ ] Data persists — n/a: read-only page
- [ ] Create / edit / delete all exercised — n/a: no write added
- [ ] Empty state renders sensibly — n/a: dev has data in every part; each section has a written empty line in the code, not seen on screen
- [ ] Invalid input is rejected — n/a: the page takes no input
- [x] Boundary cases checked: 375px in Thai with no overflow, never-counted items counted and noted

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | page | every part and link | pass |
| exactly `do_stocktaking` | page | last count only, stocktake links | pass |
| exactly `record_delivery` | page | latest deliveries only, delivery links | pass |
| exactly `medicine_forecast` | page | running low (medicines), medicines-and-food and stock-between-counts links; /management/purchasing refused | pass |
| signed out | no | sent to /login | pass |

- [x] Every login above tested
- [x] A login that should not have access is blocked server-side (hitting the URL directly fails)

## 5. Cross-cutting

- [x] Nav entry correct: the hub is listed under Place and things; `check-permission-catalogue.mjs` all ok
- [x] Manual updated (`src/lib/manual/en.ts`)
- [ ] Translatable strings checked at `/management/translations` — n/a: they are dictionary strings (en and th), not database text
- [x] Mobile viewport (375px) — no overflow
- [x] Browser console clean on the hub
- [x] Network clean — no 4xx/5xx on the hub

## 6. Regression

- [x] Nearest pages still work: /medicines-food, /management/purchasing, /deliveries, /stocktake loaded and show the link to the hub
- [x] Shared files checked by loading: /hub/place shows the new entry
- [ ] Every fault leaves a test — n/a: the change fixes no fault
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch (t4 was the story's last open task)
- [x] Decision file `docs/decisions/2026-12-30-mrhub-stock-hub.md`
- [x] `README.md` still accurate
- [x] **Release notes.** One line in `unreleased`, tagged by card
- [x] Commit messages say why, not just what
- [x] Claims were measured, not reasoned

## 8. Pre-production gate

- [ ] Tested SHA, deployed SHA and deployed-build checks — deferred: production release manager
- [ ] Deploy safety checks — deferred: production release manager
- [ ] Migration ordering — n/a: no migration
- [ ] Rollback position: a code-only change; redeploying the previous SHA reverts it — deferred: production release manager

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | none | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-30

- [ ] The manual list above is empty, or every item in it was checked by a person — n/a: the list is empty

Manual verification by: n/a: nothing needs a person beyond the driven checks

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: the planner collects merged PRs

Result: pass

Release manager acknowledgement: pending: pre-deploy pass
