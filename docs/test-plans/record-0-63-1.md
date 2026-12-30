# Feature test plan — record-0-63-1

## Header

| | |
|---|---|
| Feature | The `0.63.1` release record, the handover after it, and five backlog tasks' readings |
| Backlog item | `#stkjb` t1 and t2, `#phorg` t7, `#9b0vq` t4, `#stpie` t1, all left open with what was read |
| Branch / worktree | `claude/record-0-63-1` @ `C:\Development\Animal_Shelter_cut-release-0-63-1` |
| Dev server | not started — documents only |
| PR | opened from this branch |
| Tested by / date | Claude (release manager session) / 2026-12-30 |
| Carries a migration? | no |
| Tested at SHA | `0acf52d58` + this branch's commit |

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
- [x] `#9b0vq` t4, `#phorg` t7, `#stpie` t1, `#stkjb` t2 — each names a page opened, a comparison made or a pass finished on production, and none has happened yet, so none is ticked
- [x] No placeholder left in the record

## 5. Cross-cutting

- [ ] Nav, manual, translations, mobile — n/a: documents

## 6. Regression

- [x] Handover under the 150-line limit

## 7. Documentation

- [ ] Backlog task ticked — n/a: no task is met by its own test; all five carry the new reading
- [ ] **Release notes.** — n/a: nobody using the app sees release paperwork
- [x] Commit messages say why, not just what

## 8. Pre-production gate

- [ ] Deployed and verified — n/a: nothing deploys

## Defects found

None in this PR. The release's defects are in the record.

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Signed in on production: Playing cards, Files, the cashflow forecast against what was billed, an edit page full of pictures, and the sign-in page on a phone | production |
| 2 | The pending plans named in the `0.63.1` record, and those carried from earlier ones | where each says |

## Sign-off

- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager session)  Date: 2026-12-30

Manual verification by: pending: the two rows above

### Result

Result: pass
