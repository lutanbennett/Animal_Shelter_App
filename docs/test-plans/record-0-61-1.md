# Feature test plan — record-0-61-1

## Header

| | |
|---|---|
| Feature | The `0.61.1` release record and the handover after it |
| Backlog item | none — `docs/release-procedure.md` §8, *Record it* |
| Branch / worktree | `claude/record-0-61-1` @ `C:\Development\Animal_Shelter_cut-release-0-61-1` |
| Dev server | not started — documents only |
| PR | opened from this branch |
| Tested by / date | Claude (release manager session) / 2026-12-26 |
| Carries a migration? | no |
| Tested at SHA | `bcfd4fd88` + this branch's commit |

## 1. Scope and risk

- [x] Change is described in one sentence — one release record and one handover
- [x] Files/areas touched listed — documents only; no `src/`, `worker/`, script or migration
- [x] Cards affected identified — none
- [x] Out of scope written down — the faults the record names as found and not fixed

## 2. Automated gates

- [ ] `node scripts/gates.mjs` — n/a: documents only
- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit
- [x] `node scripts/check-release-handover.mjs` — run before the PR

## 3. Schema and data — *skip if no migration*

- [ ] Migration — n/a: none

## 4. Functional checks

- [x] No placeholder left in the record — the script that filled it stops if one remains
- [ ] CRUD, empty state, access — n/a: documents

## 5. Cross-cutting

- [ ] Nav, manual, translations, mobile — n/a: documents

## 6. Regression

- [x] Handover under the 150-line limit

## 7. Documentation

- [ ] **Release notes.** — n/a: nobody using the app sees release paperwork
- [x] Commit messages say why, not just what

## 8. Pre-production gate

- [ ] Deployed and verified — n/a: nothing deploys

## Defects found

None in this PR. The release's defects are in the record.

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Signed in on production: Home, typing "show me the bills"; Report explorer, Bills by supplier and Vaccinations; Cashflow opens | production |
| 2 | The pending plans named in the `0.61.1` record, and those carried from `0.61.0` and `0.60.0` | where each says |

## Sign-off

- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager session)  Date: 2026-12-26

Manual verification by: pending: the two rows above

### Result

Result: pass
