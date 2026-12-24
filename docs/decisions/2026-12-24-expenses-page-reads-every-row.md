# The Expenses page reads every row (#exrcp)

Cause: the page called `expense_report`, `expense_less_precise` and `expense_month_only` once each, with no paging. PostgREST caps a set-returning RPC at 1,000 rows and returns no error, so any year with more than 1,000 bill lines summed a truncated list. `expenses/export` and the tax pack already paged through `allRows`; the page did not.

Fix: `allRowsResult` (beside `allRows` in `src/lib/bills/export.ts`) pages with `.range()` and returns `{ data, error }` so the page's failure notice still works. Tested in `src/lib/bills/all-rows.test.mjs`.

Proof on dev, 2026-12-24: page total for 2026 is ฿899,993, which includes one ฿333 month-only bill; without it ฿899,660, which is the explorer's ฿899,660.16 over 1,067 lines. Before the fix the page showed ฿860,628. Other readers of these functions (export route, tax pack via `expense-lines.ts`) already page. No migration.
