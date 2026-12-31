# Feature test plan

## Header

| | |
|---|---|
| Feature | Loader for past CBC results: moves the typed ones and records the ones read from the attached reports |
| Backlog item | `docs/backlog.md` → #cbcch, task t6 (not ticked: waits for Lutan's sample check) |
| Branch / worktree | `claude/cbcch-fill` @ `C:\Development\Animal_Shelter_cbcch-fill` |
| Dev server | not used: a script, no page changed |
| PR | this PR |
| Tested by / date | Claude, 2026-12-31 |
| Carries a migration? | no |
| Tested at SHA | ffb5924d4 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed: `scripts/backfill-cbc-values.mjs`, `scripts/lib/cbc-backfill.mjs`, `src/lib/blood-values/analytes.ts`, README, decision file
- [x] Cards affected identified: none change; the values show to whoever holds `medical.blood_tests`, as before; admin and the public unaffected
- [x] Anything explicitly **out of scope** written down: the production save, ticking t6, and the chemistry panel (t7)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every exit code `0`

```
=== gates: typecheck exited 0 after 103s
=== gates: lint exited 0 after 265s
=== gates: test exited 0 after 186s
=== gates: build exited 0 after 260s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 4. Functional checks

- [x] Happy path works end to end: on dev, `export`, dry run, `--apply`
- [x] Data persists: a second load is refused because the test now has values
- [ ] Create / edit / delete all exercised — n/a: the script only adds rows
- [x] Empty state renders sensibly: a blank value is left off and counted
- [x] Invalid input is rejected with a readable message: a typed value not in the box, a test not waiting
- [x] Boundary cases checked: comma thousands, "-" as blank, HCT and PCV together, dev run

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | no change | no change | not driven: no page or policy changed |

- [ ] Every login above tested — n/a: no page, policy or card changed
- [ ] A login that should not have access is blocked server-side — n/a: no access rule changed

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no page
- [ ] Manual updated — n/a: no screen changed
- [ ] Translatable strings — n/a: no user-facing strings
- [ ] Mobile viewport — n/a: no UI change
- [ ] Browser console clean — n/a: no UI change
- [ ] Network clean — n/a: no UI change

## 6. Regression

- [x] The nearest code still works: unit tests for the loader's names and the blood value rows pass in the test gate
- [ ] Shared file checked from a second page — n/a: `analytes.ts` only gains names, covered by the tests
- [x] **Every fault leaves a test.** `scripts/cbc-backfill.test.mjs` covers the printed names that did not chart
- [x] Nothing merged from `main` during `sync` was broken: nothing to merge

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` — n/a: t6 is ticked only after Lutan's yes and the save
- [x] Non-obvious design choices added as a new file in `docs/decisions/`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: a script, and nothing is saved to the live system by this PR
- [x] Commit messages say why, not just what
- [x] Claims in commit messages and the decision file were measured

## 8. Pre-production gate

- [x] Tested SHA recorded in the header
- [ ] Deployed SHA matches the tested SHA — deferred: release manager
- [ ] Deployed to test — n/a: a script run from a checkout, not part of the deployed app
- [ ] Smoke-tested on test.lannacare.org — n/a: nothing deployed changes a page
- [ ] Timezone-sensitive behaviour — n/a: no "today" logic
- [ ] Boundary or banding change — n/a: none
- [ ] Evidence is the tool's actual output — n/a: only the gates block is pasted
- [ ] Public pages re-checked — n/a: untouched
- [ ] Production ref line read — n/a: no deploy from this PR
- [ ] strip-baked-env line — n/a: no deploy from this PR
- [ ] New secret/env var — n/a: none added
- [ ] Migration ordering — n/a: no migration
- [ ] Production dry-run of a migration — n/a: no migration
- [ ] Backup before a destructive migration — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [x] Rollback position stated: revert the merge; this PR writes nothing to production

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | medium | NOVEL and VDC names (WBCs, RBCs, Neu#_seg) did not join the standard chart lines | fixed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Sample of 10 reports against their files, before the production save | chat, and `.local/cbc-backfill/production/sample-of-10.html` in the main checkout |

## Sign-off

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-31

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Lutan's check of the sample of 10

Manual verification by: pending: Lutan's check of the sample of 10

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: the merge

Result: pass
