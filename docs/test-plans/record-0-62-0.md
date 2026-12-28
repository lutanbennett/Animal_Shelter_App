# Feature test plan — record-0-62-0

## Header

| | |
|---|---|
| Feature | The `0.62.0` release record, the handover after it, and the backlog task the release closed |
| Backlog item | `#lgcch` t8 (`#hdfls` was closed by the Backlog session, on the same reading) |
| Branch / worktree | `claude/record-0-62-0` @ `C:\Development\Animal_Shelter_cut-release-0-62-0` |
| Dev server | not started — documents only |
| PR | opened from this branch |
| Tested by / date | Claude (release manager session) / 2026-12-28 |
| Carries a migration? | no |
| Tested at SHA | `e29b6f29c` + this branch's commit |

## 1. Scope and risk

- [x] Change is described in one sentence
- [x] Files/areas touched listed — documents and backlog data only; no `src/`, `worker/`, script or migration
- [x] Cards affected identified — none
- [x] Out of scope written down — the faults the record names as found and not fixed

## 2. Automated gates

- [ ] `node scripts/gates.mjs` — n/a: documents only
- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit
- [x] `node scripts/check-release-handover.mjs`, `check-backlog-tasks.mjs`, `check-backlog-waiting.mjs`, `check-backlog-sections.mjs` — run before the PR

## 3. Schema and data

- [ ] Migration — n/a: none

## 4. Functional checks

- [x] `#hdfls` t1's own test — `check-production.mjs scheduled-writers` reads `holding-drain (worker): last outcome ok, 0 failed in a row`
- [x] `#lgcch` t8's own test — ten first loads on production with no saved copy, 0.21 to 0.35 s, all under half a second
- [x] No placeholder left in the record
- [x] Corrected after merge: the Worker fallback failures were called *not filed*; Lutan says they are on the backlog already

## 5. Cross-cutting

- [ ] Nav, manual, translations, mobile — n/a: documents

## 6. Regression

- [x] Handover under the 150-line limit

## 7. Documentation

- [x] Backlog task ticked — `#lgcch` t8; the item stays open on t7 and t5
- [ ] **Release notes.** — n/a: nobody using the app sees release paperwork
- [x] Commit messages say why, not just what

## 8. Pre-production gate

- [ ] Deployed and verified — n/a: nothing deploys

## Defects found

None in this PR. The release's defects are in the record.

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Signed in on production: a bill's own page, Change and Save on the bills list, a new Report explorer subject, Resident care, the manual, Cashflow | production |
| 2 | The pending plans named in the `0.62.0` record, and those carried from earlier ones | where each says |

## Sign-off

- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager session)  Date: 2026-12-28

Manual verification by: pending: the two rows above

### Result

Result: pass
