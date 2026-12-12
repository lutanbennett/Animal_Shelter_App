# 2026-12-12 - exporting Bills and Expenses (#xlexp)

**CSV with a byte-order mark, not .xlsx.** It opens straight in Excel; checked in real Excel on Windows: a Thai note read back as the right code points, the amount as a number and the date as a date. `.xlsx` would move `exceljs` from a devDependency into the shipped Worker for no gain an accountant would see. The backlog item said no CSV here wrote a BOM; several already do (residents, e-donation, `downloadCsv`), so nothing else needed changing.

**Two routes, one shape** (`src/lib/bills/export.ts`): `/management/expenses/export?year=` asks `reports.expenses` read; `/bills/export?list=general|utilities` asks `bills.general` or `bills.utilities`. English headers and ISO dates.

**"The Bills list" is the two filed-bill lists.** `/bills` itself is the inbox of photos with no type yet, which has no rows worth pivoting. Maintenance bills and purchase invoices have no list screen; they are in the Expenses file.

**The Amount column adds up to the page's total.** Year-only and unreadable-date bills are not in that total, so they sit in their own column. Voided bills are left out of the Bills files (the Expenses report already leaves them out).

**Limit:** the Expenses card cannot read the bill tables, and `expense_month_only` / `expense_less_precise` return totals, not bills. So month-only, year-only and unreadable bills are one line per group with a count in "Bills", not one line per bill. Listing them singly needs a new report function (a migration), and this stream carried none.

**No button gate was added on Expenses:** the page guard asks the same activity as the route. On the two Bills pages the same holds.
