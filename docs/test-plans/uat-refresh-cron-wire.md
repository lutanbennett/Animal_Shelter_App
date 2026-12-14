# Test plan — UAT refresh cron wiring

## Header

| | |
|---|---|
| Feature | The refresh cron calls the refresh tick |
| Backlog item | `docs/backlog.md` → #uatrf t11 |
| Branch / worktree | `claude/uat-refresh-cron-wire` @ `C:\Development\Animal_Shelter_uat-refresh-cron-wire` |
| Dev server | port 3003, not used |
| PR | opened from this branch |
| Tested by / date | Claude, 2026-12-14 |
| Carries a migration? | no |
| Tested at SHA | the branch head carrying this file |

## 1. Scope and risk

- [x] Change is described in one sentence: `scheduled()` runs the UAT refresh tick, and nothing else, on the refresh cron
- [x] Files touched: `worker/index.mjs`, the en/th stuck-Waiting hint, `worker/scheduled-dispatch.test.mjs`, `scripts/test-support/`
- [x] Cards affected: none; the hint is on a product administrator page
- [x] Out of scope: no production deploy, no release, no change to `0538` or the copy module

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with all four at 0

```
=== gates: typecheck exited 0 after 14s
=== gates: lint exited 0 after 173s
=== gates: test exited 0 after 118s
=== gates: build exited 0 after 77s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Dispatch proven: the refresh cron reaches the tick and makes no other request; `*/15` never touches the refresh
- [x] The test fails with the dispatch disabled (1 pass, 1 fail), and passes with it restored
- [ ] A real refresh copies tables — pending: Lutan's production deploy, then a press (#uatrf t12, t10)
- [ ] Data, create/edit/delete, empty state, input and boundary checks — n/a: no data or form change

### Role access matrix

- [ ] Every login tested — n/a: no page, action or permission changed
- [ ] Blocked server-side — n/a: no access change

## 5. Cross-cutting

- [ ] Nav entry — n/a: none added
- [ ] Manual — n/a: the manual does not quote the hint
- [ ] Translations — n/a: one existing platform string reworded in en and th, no new key
- [ ] Mobile viewport — n/a: one sentence of wrapping text
- [ ] Browser console — n/a: no client code changed
- [ ] Network — n/a: no page requests changed

## 6. Regression

- [x] The 15-minute cron still runs its own stages (dispatch test), and `check-scheduled-jobs` passes
- [x] Shared test loader change: the whole test suite passes
- [x] Nothing merged from `main` was broken (gates run after sync)

## 7. Documentation

- [x] Backlog tasks updated on this branch: #uatrf t11 done, t12 added
- [x] Decision recorded in `docs/decisions/2026-12-14-uat-refresh-cron-wire.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: Worker code not yet deployed, and only a product administrator's refresh is affected
- [x] Commit messages say why
- [x] Claims were measured: the unwired import was read in `worker/index.mjs`; whether a second daily email went out was not checked, and the note says so

## 8. Pre-production gate

- [ ] Tested build and deployed checks — deferred: release manager
- [ ] Refresh observed on production — deferred: Lutan
- [ ] Migration ordering — n/a: no migration
- [ ] Rollback — n/a: `wrangler rollback` of the Worker restores the previous entry; no schema

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | medium | The refresh cron also re-ran every 15-minute stage, and the once-a-day ones on the :07 tick | fixed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

### Automated and scripted checks

- [x] Everything verifiable without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-14

### Manual verification

- [ ] The manual list above is empty — n/a: nothing to look at before the deploy

Manual verification by: n/a: nothing to look at; the live proof is the deferred line in section 8

### Result

- [x] Open defects fixed or accepted
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: merge

Result: pass
