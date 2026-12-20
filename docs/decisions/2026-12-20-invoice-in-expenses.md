# 2026-12-20: the invoice number in the Expenses file and the tax pack (`#invex` t1)

Migration `0583_invoice_in_expenses.sql`; harness `scripts/prove-invoice-in-expenses.mjs` (dev, rolled back).

**Step zero.** Neither `expense-lines.ts` nor `tax-pack.ts` named an invoice number, and no decision covered it: the gap was there.

## What shipped
- `expense_report` and `expense_month_only` return `invoice_number` as a new LAST column. Dropped and recreated (a return type cannot change in place), then owner `rls_definer` and `revoke from public, anon` / `grant to authenticated, service_role` put back; read back from `pg_proc` on dev: owner, ACL and every old column identical. The card asked (`reports.expenses`, read) is unchanged.
- **The live body was not the one the brief named.** `expense_report` in 0551 still read `stock_deliveries.amount`; **0558** had restated it without the stock and visit money. The first draft of 0583 copied 0551 and failed on dev (`column s.amount does not exist`); 0583 was corrected to 0558's body and re-run on dev. A later restatement of these functions must start from 0558 (report) and 0551 (month-only), and read the live definition first.
- `expense_less_precise` is untouched: it returns totals per precision, not bills, so there is no single number to return.
- `expense-lines.ts` carries `invoice_number` into `invoiceNumber`; both routes pass `withInvoice: true` to `billsCsv`. The tax pack spreads each line, so its number survives.

## Release order (for the release manager)
Apply 0583 first, then deploy the app. The OLD app against the NEW functions works: it reads columns by name and ignores the extra one. The NEW app against the OLD functions would write blank numbers (it reads an absent field as null), so deploy the app only after the migration.

## The Expenses screen
Not changed. It lists totals by type, not one row per bill with the paper in hand, so a number there would crowd it with nothing to match against; the ask was the files. Redesigning that page is `#00e3u`'s.

## Proof (dev, 2026-12-20)
Totals before and after on the same data: report 51 rows / 48307.61, month-only 1 row / 333.00. `expense_report` over every year: 17.6-39.5 ms before, 19.6-27.8 ms after. Dev holds only 51 rows, so it shows the shape did not change, not how it scales on production; the 0539 gain (6,040 ms to 70 ms) rested on the CTE structure, which is unchanged. Harness: the number returns for a dated bill and a month-only bill ('00123' and '000789' stay as typed), a login without the card is refused by both, another shelter's header reads nothing. Downloaded through the app: a login holding only `view_expenses` got the Expenses file and one holding only `tax_pack` got the tax pack, each with `00123` on the bill's lines (the number was set for the check and put back).

No new label: the column header is English in the CSV, like the rest of those files.
