# Expenses reads bill lines (#bdsln step 7, #expac t4 and t5)

2026-12-13. Migration `0534`, proven by `supabase/harness/0534_expense_lines_supplier_harness.sql` on dev and a driven browser run.

- **Step zero:** `0533`'s report already gave one row per bill line. What was missing was the bill, its supplier, its VAT, and per-line month-only rows.
- **`expense_report` gained `bill_id`, `supplier_id`, `supplier_name`, `vat_amount`.** A changed return type needs a drop, so grants and the `rls_definer` owner are set again.
- **`expense_month_only` now returns one row per line or old bill,** not one total per month and type, so it can carry a supplier.
- **The figures did not move:** month, type and source totals from both functions, for every dev shelter with an Admin, were byte-identical before and after `0534`.
- **The old tables are still read.** They still hold rows nothing has moved, so dropping an arm would lose money. Step 9 moves them; this migration counts nothing on production.
- **VAT** is the line's own, else the bill's when the bill has exactly one line. A bill's VAT is never split across several lines.
- **A supplier is grouped by its key, not its name.** No supplier is one group, "No supplier named", last within each type. Utility and general bills from the old tables, maintenance job bills and typed vet visit costs have no supplier key, so they sit there.
- **Bills are counted by bill, not line:** the By type table, the month-only notes, and the CSV's Bills column (1 on a bill's first row, 0 on the rest).
- `expense_less_precise` is unchanged: year-only and undated bills are totals outside the figures.

## Controls on the page (buttons follow cards)

Year links, Download, the three order buttons and Receipt links. All only read. The page, the export route and the report functions ask `reports.expenses` at read; receipt photos are checked by `bill_owner_can`, which allows that activity. Nothing ungated was found.
