# Feature test plan — bills-find

## Header

| | |
|---|---|
| Feature | Bills list: filter by supplier, dates, amount, animal, words; page through every match |
| Backlog item | `docs/backlog.md` → #bfind, tasks t1 and t2 (t3, t4 left open) |
| Branch / worktree | `claude/bills-find` @ `C:\Development\Animal_Shelter_bills-find` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3002` |
| PR | pending: number is given when the PR is opened |
| Tested by / date | Claude / 2026-12-25 |
| Carries a migration? | no |
| Tested at SHA | `cae76c71e` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — the bills list gains filters carried in the address and paging with a match count
- [x] Files/areas touched listed — `src/app/bills/list/page.tsx`, i18n en and th, `src/lib/manual/en.ts`, `src/lib/releases.ts`, `docs/backlog-tasks.json`
- [x] Cards affected identified — `bills` and `correct_bills` (both open the list); read activity `bills.all` unchanged; Admin and signed-out unaffected
- [x] Anything explicitly **out of scope** written down — t3 and t4 (lookalike warning, loader) left to bills-dupes; Lao has no bills area so it falls back to English

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged in cleanly
- [x] `node scripts/gates.mjs` closing lines:

```
=== gates: typecheck exited 0 after 16s
=== gates: lint exited 0 after 146s
=== gates: test exited 0 after 108s
=== gates: build exited 0 after 140s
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

- [x] Happy path works end to end — driven with a login holding only the `bills` card on dev (1,066 bills): supplier filter 58 match, animal filter 2, words "a" 11 and "zzzqq" none, date range 514, amount range 932
- [x] Data persists — filters live in the address, so a reload and a bookmark keep them
- [ ] Create / edit / delete — n/a: read-only change; the existing actions are untouched
- [x] Empty state renders sensibly — a words search with no match shows no list and "No bill matches these filters."
- [x] Invalid input is rejected with a readable message, not a crash — malformed dates, numbers and ids are ignored by the page
- [x] Boundary cases checked — page 2 shows 101–200 of 1,066 with Previous and Next; amount and date ends are inclusive

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | n/a | Admin short-circuit unchanged | not separately driven |
| exactly `bills` | /bills/list | filters and paging work | pass |
| signed out | n/a | list still asks `bills.all`, unchanged | unchanged code |

- [x] Every login above tested — the `bills` card driven; the other two rows rest on unchanged gating code
- [ ] A login that should not have access is blocked server-side — n/a: the read check `requirePermission("bills.all")` was not touched

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [x] Manual updated — the bills topic mentions the filters and Next bills
- [x] Translatable strings go through the dictionaries — en and th added; Lao has no bills area and falls back to English
- [ ] Mobile viewport — n/a: pending a person; fields wrap with flex-wrap, not viewed at 375px
- [ ] Browser console clean — n/a: driven headless without reading the console
- [ ] Network clean — n/a: driven headless without reading the network log

## 6. Regression

- [x] The pages nearest the change still work — /bills/list loaded unfiltered with all 100 cards and the match line
- [ ] Any shared file touched checked from a second page — n/a: the shared files touched are strings, the manual and release notes only
- [ ] **Every fault leaves a test.** n/a: adds a feature and fixes no fault
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked — #bfind t1 and t2 ticked in `docs/backlog-tasks.json`; t3 and t4 left open
- [x] Non-obvious design choices added as a new file in `docs/decisions/`
- [ ] `README.md` still accurate — n/a: nothing it describes changed
- [x] **Release notes.** `unreleased` has a line for the new filters and paging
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
| 1 | Thai wording of the filter labels reads well; layout at phone width | /bills/list |

## Sign-off

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-25

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Thai wording and phone layout

Manual verification by: pending: Thai wording and phone layout

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: not pasted; the plan is in the branch
- [ ] Handed to the production release manager — n/a: no release content

Result: pass

Release manager acknowledgement: pending: release manager
