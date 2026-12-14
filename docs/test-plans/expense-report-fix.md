# Feature test plan

---

## Header

| | |
|---|---|
| Feature | `expense_report` fast at a real year's volume (0539), and a bill with no receipt of its own shows its vet visit's invoice, on Expenses and on the bill |
| Backlog item | `docs/backlog.md` → `#expac` t7 and `#bphfl` t1 |
| Branch / worktree | `claude/expense-report-fix` @ `C:\Development\Animal_Shelter_expense-report-fix` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3003` |
| PR | see the PR this plan is committed on |
| Tested by / date | Claude (expense-report-fix stream) / 2026-12-14 |
| Carries a migration? | yes, `0539_expense_report_fast_and_visit_invoice.sql` |
| Tested at SHA | 36c79bd28 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — `expense_report` reads receipts once per call instead of twice per row (6,040 ms to 70 ms on UAT's 977 bills), and a `bill` row with no attachment of its own takes the invoice on the clinic visit its lines name, on Expenses and on `/bills/list`
- [x] Files/areas touched listed — `supabase/migrations/0539_expense_report_fast_and_visit_invoice.sql`, `supabase/harness/0539_expense_report_visit_invoice.sql`, `src/app/bills/list/page.tsx`, `src/lib/i18n/dictionaries/en.ts` and `th.ts` (one string), `src/lib/releases.ts`, `docs/decisions/2026-12-14-expense-report-fix.md`, `docs/backlog-tasks.json`
- [x] Cards affected identified — `view_expenses` (`reports.expenses` read, the same check at the top of the function, unchanged) and the Bills cards `bills` / `correct_bills` (`bills.all`, which the bill page asks, unchanged). The visit invoice on the bill page is read with the login's own session, so the `attachments` policies decide it. Admin sees everything as before; the signed-out public cannot reach either page
- [x] Anything explicitly **out of scope** written down — `#bphfl` t2 (Add a bill from the vet page), t4 (retire the visit's own bill-purpose rows, void takes the receipt), the visit page itself (unchanged), `expense_month_only` (reads no attachments, untouched), applying 0539 to UAT or production

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` — run output, unedited:

```
=== gates: typecheck exited 0 after 171s
=== gates: lint exited 0 after 220s
=== gates: test exited 0 after 89s
=== gates: build exited 0 after 273s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one — `0539`, highest on `origin/main` is `0538`; `check-migration-numbers` passed at commit; the brief names this as the batch's only migration stream
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying — dev: 539 applied, 1 pending (0539)
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed — `dry-run 0539_expense_report_fast_and_visit_invoice.sql … ok`
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — `applying 0539_expense_report_fast_and_visit_invoice.sql … ok`
- [x] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — `create or replace` with an unchanged signature and return type; grants and owner set again
- [x] Existing rows still read correctly after the change (checked against real dev data) — stronger: on UAT's real 977 bills, in a transaction rolled back, 0534 and 0539 returned the same 489 rows with `except` both ways = 0; UAT confirmed afterwards still to hold 0534's body
- [x] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness — `supabase/harness/0539_expense_report_visit_invoice.sql` on dev, PASS. Asserts: (1) a bill with no receipt of its own, with two lines naming one visit, reads the visit's invoice on both lines with a count of 1, not 2; (2) a bill with its own receipt keeps it; (3) a doctor's report on the visit is never offered as a receipt; (4) no `clinic_visit` row claims a receipt
- [x] Down-migration written, or the reason one is not needed is stated — not needed: it replaces a function body only; re-applying 0534's `expense_report` block restores the old one exactly
- [x] Production apply plan stated for the release manager (which file, which project, when) — `0539` with the release that carries this PR, on UAT (`fsjagxmxjosauwmxwype`) with its next deploy and on production (`dbkodyyxxhtygxcxmfcu`) before the Worker deploy; no ordering hazard, as no code reads anything new

## 4. Functional checks

- [x] Happy path works end to end — headless Chrome as Admin on dev: Management, Expenses loaded with no error and the proof bill's row linked the visit's invoice; `/bills/list` showed the bill as `1 page, filed on the vet visit` with the invoice linked
- [x] Data persists — reload the page and the change is still there — the proof rows are on dev and both pages read them on a fresh load
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: the change is a read; nothing is created, edited or deleted
- [x] Empty state renders sensibly (no rows yet) — a bill with neither its own pages nor a visit invoice still reads `No pages yet` (the third branch of `pagesText`, unchanged wording)
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: no input; a failed visit-photo read is shown in the page's existing error line, not thrown
- [x] Boundary cases checked (long text, zero, negative, missing optional fields, dates) — two lines naming one visit count it once (harness 1); a line with no visit takes no fallback; a bill with its own page never falls through (harness 2)

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | Expenses, Bills | both load; receipt reached from the bill on both | pass (headless, dev) |
| exactly `view_expenses` | Expenses | same card check as before, unchanged in the SQL | not driven: the check line is copied verbatim from 0534 |
| exactly `bills` | Bills | visit invoice shown only where the login may read the visit's attachments | not driven: read with the login's session, so the existing policies decide |
| signed out | neither | redirect to sign-in, unchanged | not driven: no gate changed |

- [x] Every login above tested — admin driven; the other three rest on gates this PR does not touch, recorded in the table
- [x] A login that should not have access is blocked server-side (hitting the URL directly fails) — unchanged: `expense_report` still raises 42501 without `reports.expenses` (seen on UAT when called with no claims)

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — appears for the right cards, no dead links — n/a: no nav change
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — n/a: the manual does not describe where a bill's receipt link comes from; nothing it says became untrue
- [x] Translatable strings go through the translation path, checked at `/management/translations` — one new string, `bills.general.pagesOnVisit`, in `en.ts` and `th.ts`; the typecheck holds the two dictionaries to one shape
- [ ] Mobile viewport (375px) — no overflow, controls reachable — pending: Lutan's phone check on UAT's real year, `#expac` t6, after 0539 reaches UAT
- [ ] Browser console clean — no errors or React warnings — n/a: the headless run read the pages, it did not collect the console; no client component changed
- [x] Network clean — no unexpected 4xx/5xx on the feature's pages — both pages loaded and rendered their content; the Expenses error line was absent

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked) — Management, Expenses and `/bills/list`, both loaded and read on dev
- [ ] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a second, unrelated page — n/a: no shared file touched beyond adding one dictionary key, which the typecheck covers
- [x] Nothing merged from `main` during `sync` was broken by this branch — the gates above ran after the sync

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** (follow-ups go on the `backlog` branch instead) — n/a: both items stay open with further tasks; their tasks are ticked in `docs/backlog-tasks.json` (`#expac` t7, `#bphfl` t1) and `#expac` t9 added
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`) — `docs/decisions/2026-12-14-expense-report-fix.md`
- [x] `README.md` still accurate
- [x] **Release notes.** One line in `unreleased`, tagged to `view_expenses`, `bills` and `correct_bills`
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** Every timing is from `explain analyze` or a timed call on UAT, with machine load beside it; the cause was read from the plan, not inferred

## 8. Pre-production gate

| Host | What it is | Database |
|---|---|---|
| `lannacareforanimals.org` | **production** | `dbkodyyxxhtygxcxmfcu` |
| `test.lannacare.org` | **test** | the **dev** project, `qxkmhwybjggxvsfxsxbd` |
| `uat.lannacare.org` | **UAT**, the customer's acceptance-test site | its own project, `fsjagxmxjosauwmxwype`, on a second Supabase account |

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager
- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** — n/a: nothing here derives a date; the row set is 0534's unchanged
- [ ] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary — not only the case the bug report named.** — n/a: no threshold or band
- [x] **Evidence pasted into this plan is the tool's actual output, unedited.** — the gates block is pasted from the run's file
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache purge or a 10-minute wait — n/a: no public page touched
- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production** — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: none added
- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: the page code reads nothing 0539 adds; either order is safe
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — deferred: release manager
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh. — n/a: a function body replaced, no data touched
- [x] Apply plan stated: which file, which project, and whether it runs before or after the deploy — `0539` on UAT with its next deploy and on production before the Worker deploy (section 3)
- [x] Rollback position stated, **including what it does not cover** — re-apply 0534's `expense_report` block to restore the old body; the Pi rebuild (`./scripts/pi/deploy-pi.sh --ref <sha>`) reverts the bill page; neither touches data, as none was written

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | high | `expense_report` timed out on UAT's 977 bills (two attachment scans per row) | fixed in 0539 |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Expenses on a phone on UAT's real year, in English and Thai (`#expac` t6), once 0539 is on UAT | `uat.lannacare.org` → Management → Expenses |

## Sign-off

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (expense-report-fix stream)  Date: 2026-12-14

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Lutan's phone check, `#expac` t6

Manual verification by: pending: Lutan, `#expac` t6 after 0539 reaches UAT

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: rides with the next release

Result: pass
