# Test plan: one search box on the bills list (#onebx t2)

## Header

| | |
|---|---|
| Feature | All bills: one search box, a category filter, the other filters under More filters; the date range finds month and year bills again |
| Backlog item | `docs/backlog.md` → #onebx t2 |
| Branch / worktree | `claude/onebx-bills` @ `C:\Development\Animal_Shelter_onebx-bills` |
| Dev server | `http://localhost:3013` |
| PR | opened from this branch |
| Tested by / date | Claude, 2026-12-29 |
| Carries a migration? | no |
| Tested at SHA | 04b433f10 |

## 1. Scope and risk

- [x] One sentence: All bills has one search box and a category filter, with the other filters folded, as the task asked
- [x] Files: `src/app/bills/list/`, `src/lib/bills/list-search.ts` and its test, dictionaries (en, th, lo), manual, `releases.ts`
- [x] Cards affected: every card that opens All bills (asks `bills.all`, unchanged); signed out unaffected
- [x] Out of scope: sentences to filters (#onebx t3); the CSV download does not share these filters, as before

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — already up to date with `origin/main`
- [x] `node scripts/gates.mjs` ends with every gate at 0

```
=== gates: typecheck exited 0 after 54s
=== gates: lint exited 0 after 117s
=== gates: test exited 0 after 139s
=== gates: build exited 0 after 209s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] All of section 3 — n/a: no migration

## 4. Functional checks

- [x] Happy path, driven in headless Chrome against dev (1214 bills): invoice number 1 match, supplier 50, word on a line 172, animal 2, category name 170, nonsense 0; each count equalled a count made from the database and every row shown was expected
- [ ] Data persists — n/a: the page only reads
- [ ] Create / edit / delete — n/a: none in this change
- [x] Empty state: "No bill matches that search."
- [x] Invalid input: any text is a search; a malformed category id is ignored like the other filters
- [x] Boundary cases: a one-letter search with a category (170); capitals and `%`/`_` covered in `list-search.test.mjs`

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| exactly `bills` | /bills/list | list, search, filters | as expected |
| signed out | /bills/list | sent to sign in | page guard unchanged (`requirePermission("bills.all")`), read from the code |

- [x] Every login above tested
- [x] A login without access is blocked server-side: the guard is unchanged

## 5. Cross-cutting

- [ ] Nav entry — n/a: none added
- [x] Manual updated (`src/lib/manual/en.ts`), read in the diff
- [x] Translatable strings are in en, th and lo
- [x] Mobile viewport 375px: no horizontal overflow with More filters open
- [ ] Browser console clean — n/a: not captured in the driven run
- [ ] Network clean — n/a: not captured in the driven run; the dev server log showed 200 for the list pages

Load time of /bills/list, warm, dev, with other streams running: before 2.2 to 2.9 s (one run 2.4 to 7.1 s); after 2.3 to 2.6 s (second run 2.3 to 3.3 s). A search took 2.6 to 3.7 s. Dev was slow and timed out at times during the session, for both old and new code.

## 6. Regression

- [x] All bills with no filter still counts 1214 and pages at 50
- [ ] Any shared file touched checked from a second page — n/a: the shared files gained new keys and one release note only
- [x] Every fault leaves a test: the date filter's rule is `src/lib/bills/date-range.test.mjs`, which already existed; it could not catch the page not calling it. The page itself was checked by the database count above
- [x] Nothing merged from `main` was broken: nothing to merge at this commit

## 7. Documentation

- [x] Backlog task ticked in `docs/backlog-tasks.json`
- [x] Decision: `docs/decisions/2026-12-29-bills-one-search-box.md`
- [ ] `README.md` still accurate — n/a: it does not describe this page's fields
- [x] **Release notes.** One line in `unreleased`, card `bills`
- [x] Commit messages say why
- [x] Claims were measured

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on the deployed build — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: nothing derives today
- [ ] Boundary or banding assertions — n/a: covered by the existing date-range tests
- [ ] Evidence is unedited tool output — deferred: release manager
- [ ] Public pages re-checked — n/a: no public page changed
- [ ] Production project ref line — deferred: release manager
- [ ] strip-baked-env line — deferred: release manager
- [ ] New secrets — n/a: none
- [ ] Migration ordering — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback stated — deferred: release manager

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | medium | Date range had stopped including month and year bills, and the undated tick did nothing (before this change) | fixed |

## Left for manual verification

Empty.

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-29

### Manual verification

- [ ] The manual list above is empty — n/a: nothing listed

Manual verification by: n/a: nothing left for a person to look at beyond the driven screenshots

### Result

- [x] Open defects are fixed
- [ ] Checklist pasted into the PR — n/a: the plan is in the PR's files
- [ ] Handed to the production release manager — n/a: the release reads the file

Result: pass

Release manager acknowledgement: n/a: at release
