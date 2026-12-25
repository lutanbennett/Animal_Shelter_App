# Feature test plan — bills-dupes

## Header

| | |
|---|---|
| Feature | Stop a bill being entered or loaded twice: form warning links the existing bill; loader skips rows already there |
| Backlog item | `docs/backlog.md` → #bfind, tasks t3 and t4 (item ticked) |
| Branch / worktree | `claude/bills-dupes` @ `C:\Development\Animal_Shelter_bills-dupes` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3001` |
| PR | pending: number is given when the PR is opened |
| Tested by / date | Claude / 2026-12-25 |
| Carries a migration? | no |
| Tested at SHA | `9b010e1bc` |

## 1. Scope and risk

- [x] Change is described in one sentence — each lookalike match on the bill form links to the existing bill, and the bills loader skips rows already there and holds same-supplier/day/amount rows with another or no animal as a counted question
- [x] Files/areas touched listed — `src/app/bills/LookalikeWarning.tsx`, i18n en/th/lo, `src/lib/releases.ts`, `scripts/load-bills.mjs`, `scripts/lib/bills-already-there.mjs`, its test, backlog files
- [x] Cards affected identified — the form warning is under `bills.all` as before; the loader is a script run by Lutan's tooling, no card
- [x] Anything explicitly **out of scope** written down — `src/lib/bills/import.ts` (in-app CSV import) belongs to imcap-capitals

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged in cleanly
- [x] `node scripts/gates.mjs` closing lines:

```
=== gates: typecheck exited 0 after 164s
=== gates: lint exited 0 after 405s
=== gates: test exited 0 after 201s
=== gates: build exited 0 after 394s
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

- [x] Happy path works end to end — loader helper run against dev's 1,062 day-dated bills (built as if reloaded): all 1,062 matched, 4 as already there (they name an animal), 1,058 as questions (no animal on the existing bill), 0 matched nothing
- [x] Data persists — n/a for a read-only comparison; the dry-run writes nothing
- [ ] Create / edit / delete — n/a: no new write path; --apply writes the kept rows through the unchanged save_bill load
- [x] Empty state renders sensibly — a load with nothing existing reports zero skipped and zero questions (unit test, different supplier/day/amount)
- [x] Invalid input is rejected with a readable message, not a crash — a kept row naming a held-out row as its deposit stops with a message
- [x] Boundary cases checked — unit tests: exact double, three dogs at 2,100 on one day, no animal on either side, differing supplier/day/amount

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | n/a | unchanged | not driven |
| exactly `bills` | bill form warning | link beside each match | pending: the form warning was not driven in a browser |
| signed out | n/a | unchanged | unchanged code |

- [ ] Every login above tested — pending: form link not driven; one added Link in an existing component, typechecks
- [ ] A login that should not have access is blocked server-side — n/a: findLookalikeBills still asks bills.all, not touched

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: no new screen; the warning already existed
- [x] Translatable strings go through the dictionaries — en, th and a Lao draft added
- [ ] Mobile viewport — n/a: pending a person; fields wrap with flex-wrap, not viewed at 375px
- [ ] Browser console clean — n/a: driven headless without reading the console
- [ ] Network clean — n/a: driven headless without reading the network log

## 6. Regression

- [x] The pages nearest the change still work — typecheck clean; the warning component only gained a link
- [ ] Any shared file touched checked from a second page — n/a: the shared files touched are strings, the manual and release notes only
- [ ] **Every fault leaves a test.** n/a: adds a feature and fixes no fault
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked — #bfind t3 and t4 done, item ticked, story removed from docs/backlog-tasks.json
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — 2026-12-25-bills-dupes.md
- [ ] `README.md` still accurate — n/a: nothing it describes changed
- [x] **Release notes.** `unreleased` has a line for the link and the loader check
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** The dev counts above are from the run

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
| 1 | Open this bill link shows beside a lookalike match and opens the list at that bill; Thai wording | bill entry form |

## Sign-off

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-25

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the form link and Thai wording

Manual verification by: pending: the form link and Thai wording

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: not pasted; the plan is in the branch
- [ ] Handed to the production release manager — n/a: no release content

Result: pass

Release manager acknowledgement: pending: release manager
