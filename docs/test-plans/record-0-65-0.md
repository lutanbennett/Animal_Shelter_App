# Feature test plan — record-0-65-0

## Header

| | |
|---|---|
| Feature | The `0.65.0` release record and the handover after it |
| Backlog item | none: the record carries the readings, and the backlog files are not touched |
| Branch / worktree | `claude/record-0-65-0` @ `C:\Development\Animal_Shelter_cut-release-0-65-0` |
| Dev server | not started — documents only |
| PR | opened from this branch |
| Tested by / date | Claude (release manager session) / 2027-01-02 |
| Carries a migration? | no |
| Tested at SHA | `e355a0db4` + this branch's commit |

## 1. Scope and risk

- [x] Change is described in one sentence
- [x] Files/areas touched listed — documents only; no `src/`, `worker/`, script or migration
- [x] Cards affected identified — none
- [x] Out of scope written down — the faults the record names as found and not fixed

## 2. Automated gates

- [ ] `node scripts/gates.mjs` — n/a: documents only
- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit
- [x] `node scripts/check-release-handover.mjs` — prints *Current: the handover names 0.65.0*

## 3. Schema and data

- [ ] Migration — n/a: none

## 4. Functional checks

- [x] Every figure in the record was read from a log, a site or a database on 1 or 2 January, and each says when where it can move
- [x] No placeholder left in the record

## 5. Cross-cutting

- [ ] Nav, manual, translations, mobile — n/a: documents

## 6. Regression

- [x] Handover under the 150-line limit

## 7. Documentation

- [ ] Backlog task ticked — n/a: `#stkjb` t1 reads 2 waiting, not zero, and t2 is part done, so neither is met; both readings are in the record
- [ ] **Release notes.** — n/a: nobody using the app sees release paperwork
- [x] Commit messages say why, not just what

## 8. Pre-production gate

- [ ] Deployed and verified — n/a: nothing deploys

## Defects found

None in this PR. The release's defects are in the record.

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The pages under "Press first, on production" in the record | production |
| 2 | The pending plans named in the `0.65.0` record, and those carried from earlier ones | where each says |

## Sign-off

- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager session)  Date: 2027-01-02

Manual verification by: pending: the two rows above

### Result

Result: pass
