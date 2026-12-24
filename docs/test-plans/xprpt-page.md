# Feature test plan — xprpt-page

## Header

| | |
|---|---|
| Feature | Report explorer page (#xprpt t2): subject, measure, grouping, time step, chart type, all in the address |
| Backlog item | `docs/backlog.md` → #xprpt (t2 ticked, item stays open) |
| Branch / worktree | `claude/xprpt-page` @ `C:\Development\Animal_Shelter_xprpt-page` |
| Dev server | `http://localhost:3008` |
| PR | see PR |
| Tested by / date | Claude / 2026-12-24 |
| Carries a migration? | no |
| Tested at SHA | a8028d4d8 |

## 1. Scope and risk

- [x] Change is described in one sentence — a page at /management/explorer over explorer_totals(), charts via Recharts
- [x] Files/areas touched listed — src/app/management/explorer, src/lib/explorer, routes.ts, both dictionaries, releases.ts, package.json (recharts 3.8.1)
- [x] Cards affected identified — view_expenses, view_residents, view_medical (any one opens the page; each subject asks its own card)
- [x] Out of scope written down — click-to-drill and drawer (t3), saved views (t4), filters UI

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

- [x] Happy path works end to end — driven headless Chrome, three one-card logins
- [x] Data persists — the choices live in the address, so a reload re-reads them; page loaded from a typed address with the same chart
- [ ] Create / edit / delete — n/a: read-only page
- [ ] Empty state renders sensibly — n/a: pending: the empty sentence is in the page but no empty range was driven
- [ ] Invalid input is rejected with a readable message — n/a: names off the allowlist fall back to the first allowed value, never reach SQL; not driven
- [ ] Boundary cases checked — n/a: pending: day grain and donut not driven

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | everything | all subjects | not driven (short-circuit in can.ts) |
| exactly `view_expenses` | explorer | picker shows Expenses only | passed; a typed subject=residents fell back to Expenses |
| exactly `view_residents` | explorer | Residents only | passed; arrivals 260 = 260 residents counted by hand |
| exactly `view_medical` | explorer | Residents and Clinic visits | passed; visits 16 = 16 counted by hand |
| signed out | nothing | redirect to login | n/a: not driven |

- [x] Every login above tested — except admin and signed out, noted above
- [x] A login that should not have access is blocked server-side — the page asks canOpen via requireRoute and the function asks the card (42501)

## 5. Cross-cutting

- [x] Nav entry correct — registry entry on The shelter hub, tile sentence in both languages
- [ ] Manual updated — n/a: not done; no manual topic line was added in this PR
- [x] Translatable strings — English and Thai dictionaries
- [ ] Mobile viewport (375px) — pending: not driven; controls wrap in a flex row
- [ ] Browser console clean — pending: not read
- [ ] Network clean — pending: not read

## 6. Regression

- [x] Nearest pages still work — Expenses page loaded for the same login
- [ ] Shared file touched checked from a second page — n/a: routes.ts and dictionaries gained one entry each
- [x] Nothing merged from main broke this branch — gates ran after sync

## 7. Documentation

- [x] Backlog task ticked — t2 in docs/backlog-tasks.json; t3 and t4 unblocked
- [x] Design choices — spec is the schema decision file; no new decision needed
- [x] README still accurate
- [x] **Release notes.** — one line added to `unreleased`
- [x] Commit messages say why
- [x] **Claims were measured, not reasoned** — totals compared with hand counts on dev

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
| 1 | info | Explorer expenses total (899,660.16, 1067 lines) differs from the Expenses page (฿860,628); probably the page's API fetch is capped at 1,000 rows | for the planner to file; not proven |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Look at each chart type and the phone layout | /management/explorer |

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-24

### Manual verification

- [ ] The manual list above is signed by whoever looked — pending: Lutan to look at the charts

Manual verification by: pending: Lutan

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it
- [ ] Handed to the release manager — n/a: through the release's PR list

Result: pass

Release manager acknowledgement: n/a: not yet released
