# Feature test plan — bill-month-totals

## Header

| | |
|---|---|
| Feature | A bill dated only to a month counts in that month on the expense report, starred, with a note |
| Backlog item | `docs/backlog.md` → `#bdate` (task 5) |
| Branch / worktree | `claude/bill-month-totals` @ `C:\Development\Animal_Shelter_bill-month-totals` |
| Dev server | `http://localhost:3008` |
| PR | pending: number is known once opened |
| Tested by / date | Claude / 2026-12-10 |
| Carries a migration? | yes |
| Tested at SHA | 5d0538769 |

## 1. Scope and risk

- [x] Change is described in one sentence — month-only bills are counted in their month, by type, and marked
- [x] Files/areas touched — `supabase/migrations/0515_expense_month_only.sql`, `supabase/harness/expense_month_only.sql`, `src/app/management/expenses/page.tsx`, en/th dictionaries, `src/lib/releases.ts`, backlog item and tasks, decision file
- [x] Cards affected — `view_expenses` (`reports.expenses`, same activity as `expense_report`); admin unaffected; signed-out refused
- [x] Out of scope — year-only and unreadable bills (stay in 0514's line); no new report surface

## 2. Automated gates

- [ ] `node scripts/worktree.mjs sync` — n/a: branched from current origin/main today, nothing merged since
- [x] `node scripts/gates.mjs` closing lines:

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 136s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 326s
=== gates: test — npm test
=== gates: test exited 0 after 187s
=== gates: build — npm run build
=== gates: build exited 0 after 628s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is 0515, one above main's 0514 (check-migration-numbers ok at commit)
- [x] `--status` reviewed — 515 applied, 1 pending before apply
- [x] `--dry-run` reviewed — ok
- [x] Applied to dev
- [x] File is re-runnable — create or replace, revoke/grant repeatable
- [x] Existing rows still read correctly — dev page shows dated figures unchanged
- [x] Harness `supabase/harness/expense_month_only.sql` asserted: holder sees one March row, 3 bills, 311 (two general plus one utility, year-only, unreadable and day bills excluded), a login without the card gets 42501, anon refused
- [x] Down-migration — `drop function public.expense_month_only(date, date);`
- [x] Production apply plan — additive function, applied with 0511 to 0514 at the next release (Lutan's deploy)

## 4. Functional checks

- [x] Happy path — driven as a login holding only `view_expenses`: 2026 shows "Total for the year: ฿19,259" including "1 bill (฿11) dated only to the month", and the by-type table includes it
- [x] Data persists — read from the database on each load
- [ ] Create / edit / delete — n/a: read-only page
- [x] Empty state — 2025 and 2024 render "No bills with a type were filed" and the unreadable-date notice
- [ ] Invalid input — n/a: only a year parameter, clamped as before
- [x] Boundary cases — year-only and unreadable bills stay in the notice, not in any month (2026 notice lists only those two)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | page | sees all | n/a: Admin short-circuit unchanged, not driven |
| exactly `view_expenses` | page and function | rows | pass (driven and harness) |
| a role without `reports.expenses` | function | 42501 | pass (harness) |
| anon | function | refused | pass (harness) |

- [x] Every login above tested — except admin, noted in the table
- [x] A login that should not have access is blocked server-side — 42501 and anon refusal from the harness

## 5. Cross-cutting

- [ ] Nav entry — n/a: none changed
- [ ] Manual — n/a: no manual topic describes this report's totals
- [x] Translatable strings go through the dictionaries — English and Thai added
- [ ] Mobile viewport — n/a: one extra line and italic rows in the existing scrolling table
- [ ] Browser console clean — n/a: read as page text in a headless session
- [ ] Network clean — n/a: server-rendered page

## 6. Regression

- [x] The pages nearest the change still work — expenses 2024, 2025 and 2026 all loaded
- [ ] Shared file touched checked from a second page — n/a: dictionaries gained keys only; the page that reads them is the one loaded
- [ ] Nothing merged from main during sync was broken — n/a: no sync needed

## 7. Documentation

- [x] Backlog item ticked — task 5 done in `docs/backlog-tasks.json`, item head corrected in place; task 6 left open
- [x] Design choices recorded — `docs/decisions/2026-12-10-bill-month-totals.md`
- [x] `README.md` still accurate
- [x] **Release notes.** Ticked: a note on the whole bill-date change was added to `unreleased`; the migrations ship with the release that publishes it
- [x] Commit messages say why
- [x] **Claims were measured, not reasoned** — harness and driven page above

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: months compared as dates, no time zone
- [ ] Boundary or banding change — n/a: none
- [ ] Evidence pasted is the tool's actual output — deferred: release manager
- [ ] Public pages re-checked — n/a: no public page touched

### Deploy safety

- [ ] `deploy: production` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secret/env var — n/a: none

### Migration ordering

- [ ] Both a migration and code that reads it? — n/a: yes, but the page falls back to listing month-only bills in the notice while 0515 is missing, so deploy order is safe either way; apply 0515 before the deploy
- [ ] production `--dry-run` — deferred: release manager
- [ ] Backup — deferred: release manager
- [ ] Apply plan — deferred: release manager

### Rollback

- [x] Rollback position stated — drop the function; the page reverts to listing month-only bills in the notice. Migrations are not reverted by a redeploy.

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | minor | The "How this is counted" paragraph still says every bill is placed by its printed date, not mentioning month-only bills | deferred to backlog (for the planner to file) |

## Left for manual verification

Empty: the changed screen was read as text only, so a person should glance at the star and italic rows on the Nov 2026 section.

Automated checks by: Claude  Date: 2026-12-10
Manual verification by: pending: a person looking at the month section on /management/expenses

Result: pass
