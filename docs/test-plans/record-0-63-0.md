# Feature test plan — record-0-63-0

## Header

| | |
|---|---|
| Feature | The `0.63.0` release record, the handover after it, the runbook's `--secrets` correction, and two backlog tasks' readings |
| Backlog item | `#phfst` t2 and `#stkjb` t1, both left open with what was read |
| Branch / worktree | `claude/record-0-63-0` @ `C:\Development\Animal_Shelter_cut-release-0-63-0` |
| Dev server | not started — documents only |
| PR | opened from this branch |
| Tested by / date | Claude (release manager session) / 2026-12-29 |
| Carries a migration? | no |
| Tested at SHA | `94baf4f7c` + this branch's commit |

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

- [x] `#stkjb` t1's own test — `check-production.mjs calendar-pending` reads 2 waiting, not zero, so it is not ticked
- [x] `#phfst` t2 — `/api/site-lock` on production answers false for both sites, and both home pages say under construction
- [x] No placeholder left in the record

## 5. Cross-cutting

- [ ] Nav, manual, translations, mobile — n/a: documents

## 6. Regression

- [x] Handover under the 150-line limit

## 7. Documentation

- [ ] Backlog task ticked — n/a: neither task's own test is met; both carry the new reading
- [ ] **Release notes.** — n/a: nobody using the app sees release paperwork
- [x] Commit messages say why, not just what

## 8. Pre-production gate

- [ ] Deployed and verified — n/a: nothing deploys

## Defects found

None in this PR. The release's defects are in the record.

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Signed in on production: the welcome video on an iPhone, a photo sent from a phone, Cashflow, the Residents list, the backup tile | production |
| 2 | The pending plans named in the `0.63.0` record, and those carried from earlier ones | where each says |

## Sign-off

- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager session)  Date: 2026-12-29

Manual verification by: pending: the two rows above

### Result

Result: pass
