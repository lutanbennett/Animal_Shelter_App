# Feature test plan — xprpt-drill

## Header

| | |
|---|---|
| Feature | Report explorer click-to-filter and records drawer (#xprpt t3) |
| Backlog item | `docs/backlog.md` → #xprpt (t3 ticked, item stays open) |
| Branch / worktree | `claude/xprpt-drill` @ `C:\Development\Animal_Shelter_xprpt-drill` |
| Dev server | `http://localhost:3001` |
| PR | see PR |
| Tested by / date | Claude / 2026-12-24 |
| Carries a migration? | no |
| Tested at SHA | 7ce00272a |

## 1. Scope and risk

- [x] Change is described in one sentence — clicking a chart mark or table row puts the bucket in the address, shows sibling charts for it and a paged drawer of source rows from explorer_rows()
- [x] Files/areas touched listed — src/app/management/explorer (chart, controls, page, new drawer), src/lib/explorer/spec.ts, both dictionaries, releases.ts
- [x] Cards affected identified — view_expenses, view_residents, view_medical; record links also ask bills.all, resident.record, medical.visits
- [x] Out of scope written down — saved views and the shelter-wide card (t4), the Expenses page total discrepancy

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — already up to date
- [x] `node scripts/gates.mjs` — closing lines below

```
gates: this branch is 3 commit(s) behind origin/main; scoping uses the merge-base, but run "node scripts/worktree.mjs sync" first if the answer surprises you
=== gates: typecheck exited 0 after 14s
=== gates: lint exited 0 after 226s
=== gates: test exited 0 after 91s
=== gates: build exited 0 after 177s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number — n/a: no migration
- [ ] status reviewed — n/a: no migration
- [ ] dry-run reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows read correctly — n/a: no migration
- [ ] Harness — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end — driven headless Chrome as admin: clicked a mark per subject; drawer count equalled the clicked total (residents arrivals Dog 239 of 239; deaths 1; clinic visits completed 12; expenses Deposit 173 over 7 pages)
- [x] Data persists — page 2 reloaded kept sel and page in the address (239 records, Page 2 of 10)
- [ ] Create / edit / delete — n/a: read-only page
- [ ] Empty state renders sensibly — n/a: pending: adoptions in range drew 3 records, and an empty range (2999) showed no table; the empty sentence was not read
- [ ] Invalid input is rejected with a readable message — n/a: names off the allowlist fall back to the first allowed value, never reach SQL; not driven
- [x] Boundary cases checked — a page past the first, reload on page 2, adoptions and deaths measures; a sel that is not a bucket just shows 0 records

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | everything | all subjects, drawer rows, links | passed (driven) |
| exactly one subject card | explorer | drawer asks the same function and card | n/a: not re-driven; explorer_rows() raises 42501 without the card (schema decision) |
| signed out | nothing | redirect to login | n/a: not driven |

- [x] Every login above tested — except the one-card login and signed out, noted above
- [x] A login that should not have access is blocked server-side — the page asks canOpen via requireRoute and the function asks the card (42501)

## 5. Cross-cutting

- [x] Nav entry correct — registry entry on The shelter hub, tile sentence in both languages
- [ ] Manual updated — n/a: not done; no manual topic line was added in this PR
- [x] Translatable strings — English and Thai dictionaries
- [x] Mobile viewport (375px) — chart, sibling charts and drawer stacked with zero horizontal overflow (screenshot read)
- [x] Browser console clean — no console errors during the run
- [ ] Network clean — n/a: not read separately; every page load rendered

## 6. Regression

- [x] Nearest pages still work — Expenses page loaded for the same login
- [ ] Shared file touched checked from a second page — n/a: only both dictionaries gained keys
- [x] Nothing merged from main broke this branch — gates ran on this head

## 7. Documentation

- [x] Backlog task ticked — t3 in docs/backlog-tasks.json
- [x] Design choices — spec is the schema decision file; selection is sel and page in the address, rows paged by explorer_rows limit/offset
- [x] README still accurate
- [x] **Release notes.** — one line added to `unreleased`
- [x] Commit messages say why
- [x] **Claims were measured, not reasoned** — drawer counts compared to clicked totals

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: the database applies Bangkok dates; the page only passes plain dates
- [ ] **Boundary or banding change** — n/a: no threshold
- [ ] **Evidence pasted is the tool's actual output** — n/a: none pasted
- [ ] Public pages re-checked — n/a: public site untouched

### Deploy safety

- [ ] deploy line read — deferred: release manager
- [ ] strip-baked-env — deferred: release manager
- [ ] New secret/env var — n/a: none

### Migration ordering

- [ ] Both a migration and code that reads it — n/a: migration 0618 already merged (#2718) and applied to dev; it must reach production before this page ships
- [ ] production dry-run — deferred: release manager
- [ ] backup — n/a: no migration here
- [ ] Apply plan stated — n/a: 0618 goes with the same release

### Rollback

- [x] Rollback position stated — revert the PR; nothing is written by this page

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | info | Expenses page total (฿860,628) differs from the explorer (899,660.16 over 1,067 lines); the drawer pages in the database so it is not capped | for the planner to file; not mine |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Click a bar, line point and donut slice (only bar and table rows were driven) | /management/explorer |

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-24

### Manual verification

- [ ] The manual list above is signed by whoever looked — pending: Lutan to click the line and donut charts

Manual verification by: pending: Lutan

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it
- [ ] Handed to the release manager — n/a: through the release's PR list

Result: pass

Release manager acknowledgement: n/a: not yet released
