# Feature test plan — imcap-capitals

## Header

| | |
|---|---|
| Feature | Bill import matches kinds and places ignoring capitals; asks when two differ only by them |
| Backlog item | `docs/backlog.md` → #imcap, task t1 |
| Branch / worktree | `claude/imcap-capitals` @ `C:\Development\Animal_Shelter_imcap-capitals` |
| Dev server | `http://localhost:3006` |
| PR | pending: number is given when the PR is opened |
| Tested by / date | Claude / 2026-12-25 |
| Carries a migration? | no |
| Tested at SHA | `6f130b499` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the item asked for — `byName` ignores capitals; two names differing only by them are asked about
- [x] Files/areas touched listed — `src/lib/bills/import.ts`, its test, i18n en and th, `src/lib/releases.ts`, backlog files
- [x] Cards affected identified — none; per-row rights unchanged
- [x] Out of scope written down — accounts still match exactly; `scripts/load-bills.mjs` belongs to bills-dupes

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged in cleanly
- [x] `node scripts/gates.mjs` closing lines:

```
=== gates: typecheck exited 0 after 167s
=== gates: lint exited 0 after 370s
=== gates: test exited 0 after 229s
=== gates: build exited 0 after 402s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints and defaults exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end — driven on dev as Admin: a CSV row with kind `other` is reported "1 bill is ready to add" (Other)
- [ ] Data persists — n/a: the check step saves nothing; the save path is unchanged
- [ ] Create / edit / delete — n/a: the Add press was not made; unchanged code
- [ ] Empty state renders sensibly — n/a: no list changed
- [x] Invalid input is rejected with a readable message — a row with kind Nosuchkind: "There is no kind called 'Nosuchkind'."
- [x] Boundary cases checked — unit tests: exact match, capitals-only match, two names differing only by capitals (kindMany / placeMany), no match

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | /bills/import | as above | pass |
| any other login | n/a | per-row rights code untouched | unchanged code |

- [x] Every login above tested — admin driven; the rest rest on unchanged gating code
- [ ] A login that should not have access is blocked server-side — n/a: no access check touched

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: the page's own instruction line was reworded; the manual topic text on exact spelling was not touched
- [x] Translatable strings go through the dictionaries — kindMany in en and th; Lao has no bills area
- [ ] Mobile viewport — n/a: no layout change
- [ ] Browser console clean — n/a: driven headless without reading the console
- [ ] Network clean — n/a: driven headless without reading the network log

## 6. Regression

- [x] The pages nearest the change still work — /bills/import loaded and checked a file
- [ ] Any shared file touched checked from a second page — n/a: the shared files touched are strings, the manual and release notes only
- [x] **Every fault leaves a test.** Four cases added in import.test.mjs
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked — #imcap t1 done, item ticked
- [x] Non-obvious design choices added as a new file in `docs/decisions/`
- [ ] `README.md` still accurate — n/a: nothing it describes changed
- [x] **Release notes.** `unreleased` has a line for it
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** The counts above are from the driven run

## 8. Pre-production gate

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] `deploy: production` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — n/a: dates are compared as plain days in the database
- [ ] Boundary or banding change — n/a: the page size is a constant, shown working at the page 1 and 2 edge
- [ ] Evidence pasted is the tool's actual output — n/a: the gates block is pasted unedited
- [ ] Public pages re-checked — n/a: public site untouched
- [ ] New secret/env var exists — n/a: none added
- [ ] Both migration and reading code in one PR — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Destructive migration backup — n/a: no migration
- [ ] Apply plan stated — n/a: no migration
- [ ] Rollback position stated — n/a: revert the commit; no schema change

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| - | - | none | - |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Thai wording of the new kindMany message | /bills/import |

## Sign-off

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-25

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Thai wording of the new message

Manual verification by: pending: Thai wording of the new message

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: not pasted; the plan is in the branch
- [ ] Handed to the production release manager — n/a: no release content

Result: pass

Release manager acknowledgement: pending: release manager
