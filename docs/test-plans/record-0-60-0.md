# Feature test plan — record-0-60-0

## Header

| | |
|---|---|
| Feature | The `0.60.0` and `0.60.1` release records, the handover after them, and one new runbook step |
| Backlog item | none — `docs/release-procedure.md` §8, *Record it* |
| Branch / worktree | `claude/record-0-60-0` @ `C:\Development\Animal_Shelter_cut-release-0-60-0` |
| Dev server | not started — documents only |
| PR | opened from this branch |
| Tested by / date | Claude (release manager session) / 2026-12-24 |
| Carries a migration? | no |
| Tested at SHA | `a632d355b` + this branch's commit |

## 1. Scope and risk

- [x] Change is described in one sentence — two records, one handover, a correction to the `0.59.3` record, and a `check-query-columns.mjs` step in `docs/release-procedure.md` §5
- [x] Files/areas touched listed — documents only; no `src/`, `worker/`, script or migration
- [x] Cards affected identified — none
- [x] Out of scope written down — making the page sweep a script in the repo, which is Lutan's to say

## 2. Automated gates

- [ ] `node scripts/gates.mjs` — n/a: documents only
- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit
- [x] `node scripts/check-release-handover.mjs` — run before the PR
- [x] The new runbook commands were run as written — production and UAT each answered *Every column it could read exists*

## 3. Schema and data — *skip if no migration*

- [ ] Migration — n/a: none

## 4. Functional checks

- [x] No placeholder left in either record — searched for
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

None in this PR. The releases' defects are in the records.

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Signed in on production: an animal's page and Edit page open, the Edit page names its enclosure, Feed Special Diets lists the animals | production |
| 2 | The 22 pending plans named in the `0.60.0` record | where each says |

## Sign-off

- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager session)  Date: 2026-12-24

Manual verification by: pending: the two rows above

### Result

Result: pass
