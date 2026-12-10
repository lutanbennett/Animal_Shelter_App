# Feature test plan — expense-less-precise-schema

## Header

| | |
|---|---|
| Feature | `expense_less_precise()` lets the expense report count bills dated only to a month, a year or not at all |
| Backlog item | `docs/backlog.md` → `#bdate` |
| Branch / worktree | `claude/expense-less-precise-schema` @ `C:\Development\Animal_Shelter_App-worktrees\expense-less-precise-schema-dcf6dc` |
| Dev server | `http://localhost:3006` |
| PR | pending: number is known once opened |
| Tested by / date | Claude / 2026-12-10 |
| Carries a migration? | yes |
| Tested at SHA | pending: filled at merge |

## 1. Scope and risk

- [x] Change is described in one sentence — adds `public.expense_less_precise(p_from, p_to)`, guarded by `reports.expenses` at read
- [x] Files/areas touched listed — `supabase/migrations/0514_expense_less_precise.sql`, `supabase/harness/expense_less_precise.sql`, decision file, `docs/backlog-tasks.json`
- [x] Cards affected identified — `view_expenses` (holds `reports.expenses`); no access rule added or changed, the function asks the same activity `expense_report` does
- [x] Out of scope written down — whether a month-only bill counts in its month (a task for Lutan's call); no `src/` change

## 2. Automated gates

- [ ] `node scripts/worktree.mjs sync` — n/a: origin/main merged by hand at the start, nothing since
- [x] `node scripts/gates.mjs` — see PR body for the four exit codes
- [ ] CI green on the PR — pending: PR not open at this commit

## 3. Schema and data

- [x] Migration number — 0514, one past origin/main's 0513 (0512 labels-views had merged)
- [x] `--status` reviewed — 514 applied, 1 pending before apply
- [x] `--dry-run` reviewed — ok
- [x] Applied to dev — applied, ok
- [x] File is re-runnable — `create or replace`, revoke/grant repeatable
- [x] Existing rows still read correctly — only dated-null rows are read; day bills never appear (harness: 999 day bill absent)
- [x] Constraints and defaults exercised — harness `supabase/harness/expense_less_precise.sql`: holder gets month/year/none rows with the right sums, outside-range year not leaked
- [x] Down-migration — `drop function public.expense_less_precise(date, date);`
- [x] Production apply plan — additive function only; runs with the next release's migrations (Lutan's step)

## 4. Functional checks

- [x] Happy path works end to end — `/management/expenses` driven as a login holding only `view_expenses`: page printed "Not in the dated figures above: 1 bill (฿11) where only the month is known. 1 bill (฿13) where the date cannot be read. 1 bill (฿2,025) where only the year is known."
- [x] Data persists — rows read back from the database through the function
- [ ] Create / edit / delete all exercised — n/a: read-only function
- [x] Empty state renders sensibly — the "cannot yet count them" line no longer shows now the function exists
- [ ] Invalid input is rejected — n/a: two date arguments only, supplied by the page
- [ ] Boundary cases — n/a: unreadable bills show in every range by design (decision file of the app PR)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| `view_expenses` only | `/management/expenses` and the function | rows | pass (page and harness) |
| a role with no `reports.expenses` | the function | refused 42501 | pass (harness) |
| anon | the function | refused | pass (permission denied, execute revoked) |

- [x] Every login above tested — harness with `request.jwt.claims` and `x-shelter-id` set, so the guard really ran
- [x] A login that should not have access is blocked server-side — 42501 above

## 5. Cross-cutting

- [ ] Nav entry — n/a: none
- [ ] Manual — n/a: no behaviour beyond the line the app PR already added
- [ ] Translatable strings — n/a: no strings added
- [ ] Mobile viewport — n/a: no layout change
- [ ] Browser console clean — n/a: page read as text in a headless session, no console reading taken
- [ ] Network clean — n/a: server-rendered page

## 6. Regression

- [x] The pages nearest the change still work — the expenses page rendered its totals beside the new line
- [ ] Shared file touched checked from a second page — n/a: no shared file touched
- [ ] Nothing merged from `main` during `sync` was broken — n/a: only schema and docs merged

## 7. Documentation

- [x] Backlog item ticked — its task is ticked; the item stays open (release apply, month-only choice)
- [x] Design choices recorded — `docs/decisions/2026-12-10-expense-less-precise-schema.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: the note says honest reports, true only once 0514 is applied to production, which is Lutan's release step; it goes in the release PR
- [x] Commit messages say why
- [x] **Claims were measured, not reasoned** — harness and driven page above

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — n/a: dates compared as dates, no time zone
- [ ] Boundary or banding change — n/a: none
- [ ] Evidence pasted is the tool's actual output — deferred: release manager
- [ ] Public pages re-checked after a cache purge — n/a: no public page touched

### Deploy safety

- [ ] `deploy: production` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secret/env var — n/a: none

### Migration ordering

- [ ] Both a migration and code that reads it? — n/a: the code that reads it (PR #2248) is already merged and degrades honestly while the function is missing
- [ ] production `--dry-run` — deferred: release manager
- [ ] Backup — deferred: release manager
- [ ] Apply plan — deferred: release manager

### Rollback

- [x] Rollback position stated — drop the function; the page reverts to saying it cannot yet count them

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | first harness runs failed on missing shelter ids and header, harness only | fixed in the harness |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Nothing visible beyond the line already shown | n/a |

## Sign-off

Automated checks by: Claude  Date: 2026-12-10

Manual verification by: n/a: the page text was read back by a driven session, no one has looked by eye

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: after CI is green
- [ ] Handed to the production release manager — pending: at release

Result: pass

Release manager acknowledgement: pending: at release
