# 2026-12-14: expense_report reads receipts once, and a bill falls through to its visit's invoice

`#expac` t7 and `#bphfl` t1, migration `0539_expense_report_fast_and_visit_invoice.sql`.

## Why Expenses timed out on UAT (measured)

UAT holds 977 `general_bills` and 374 `attachments`; production holds four bills, which is the only reason it rendered.

| Run (UAT, year to 2026-12-14, 489 rows) | Time | Machine load |
|---|---|---|
| 0534's body as the superuser (no claims) | 28 ms | 19% |
| 0534 `expense_report()` as a signed-in Admin (`role authenticated`, real claims and shelter header) | **6,040 ms** | 19% |
| 0539 `expense_report()`, same login, same transaction (rolled back, UAT untouched) | **70 ms** | 59% |

`authenticated` has `statement_timeout=8s`, and the page runs this RPC with four others in one `Promise.all`, so 6 s
was enough to tip it over. Lutan's slow load and the red error were the same event.

**The cause, from `explain analyze` run as `rls_definer` with the login's claims:** 0534 found each row's receipt
with two correlated subqueries (file at `0534:56`, count at `0534:57`) comparing `a.owner_type::text = x.src`.
Casting the column kept `attachments_owner_idx (owner_type, owner_id)` out of use, so **each of the 485 bill rows
ran two sequential scans of `attachments`**, and the restrictive per-shelter policy (`is_trusted_caller() OR
shelter_id = current_shelter_id()`, which parses the request's JSON) was checked on every attachment row each scan
passed: 485 × 2 × 374, about 6 ms per scan. The superuser bypasses row security, which is why the same SQL looked
fast when run by hand. The row set itself took 18 ms. The clinic-visit `not exists` at `0534:51`, suspected first,
was not the cost.

**The fix is the query shape, not a timeout and not an index.** The receipts are read once per call, grouped by
owner and joined on, compared as the enum. No new index: one scan per call no longer depends on the number of rows.
Every one of the 489 rows came out identical to 0534's (`except` both ways = 0).

## The fall-through (#bphfl t1)

A `bill` row whose bill has **no attachment of its own** takes the invoices (`purpose = 'bill'`) filed on the
clinic visits its lines name (`bill_lines.clinic_visit_id`), each counted once however many lines name that visit.
That is the same read `loadBillPhotos(supabase, "clinic_visit", ...)` does for the visit page, and the bill page
(`/bills/list`) now calls `loadBillPhotos` itself for those bills and says "filed on the vet visit".

- **Nothing is moved or copied.** The visit page's Bills section is unchanged, and it is what a doctor opens.
- **A bill with its own receipt keeps it**; the visit's is only the fallback. Adding a page to the bill therefore
  replaces the fallback on that bill, which is the direction `#bphfl` t4 settles (the receipt belongs to the bill).
- **A doctor's report (`purpose = 'report'`) is never offered as a receipt.**
- **A `clinic_visit` row (an old typed cost) still claims no receipt**, as 0534 decided: it is not a bill, and
  once a priced bill line names the visit that row disappears anyway (`#bdsln` step 6). Not widened.
- **Card-governed, not widened.** On Expenses the receipt comes through `expense_report`, which asks
  `reports.expenses` read exactly as before; the fallen-through file is the same kind of document a bill row
  already linked. On the bill page the visit's attachments are read with the login's own session, so the
  `attachments` policies decide what a Bills card holder sees of a visit, as on the visit page.

Proof: `supabase/harness/0539_expense_report_visit_invoice.sql` (rolled back) asserts all four rules; a headless
Chrome run as Admin on dev read the Expenses row linking the visit invoice and the bill reading "1 page, filed on
the vet visit" with the invoice linked. Dev keeps the proof rows (a bill noted *expense-report-fix proof*); dev data
is disposable.

## One PR, not schema first

The page change does not read anything 0539 adds (same signature, same columns), so code and migration do not
depend on each other in either order, and the brief made them one stream because both rewrite the same function.

## Not applied to UAT or production

Applied to dev only. 0539 reaches UAT with the next UAT deploy of a released `main` (`#expac` t9), which is what
lets Lutan do `#expac` t6 on UAT's real year. Production gets it with the release.
