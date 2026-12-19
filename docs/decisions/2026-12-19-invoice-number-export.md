# The invoice number in the bills Excel export, and the form driven (#invfu)

**Export.** `billsCsv` gained `withInvoice`, which adds an `Invoice number` column at the very end (after Supplier, VAT, Payment slip and Receipt links), so no existing column moves. The value is written exactly as stored: `00123` is `00123` in the file. A spreadsheet that opens a CSV by double-click types a column of digits as numbers and shows `123`; the release note and the manual say to format the column as text first. We do not force text with a `="00123"` wrapper, because that would put a formula in the stored value for every other tool.

**Which callers carry it.**
- `/bills/export` (All bills, Utility bills): yes. It reads `bills` directly, so it selects `invoice_number`; the file is one row per bill line, so the number repeats on each line of its bill.
- Expenses and the tax pack: **not yet.** Their lines come from the three SQL functions `expense_report`, `expense_month_only` and `expense_less_precise`, which do not return the number, and a function cannot gain a column without a migration (none is allowed in this stream). The accountant-facing files are the natural next place for it; that is a schema task for the planner to file.

**The form, driven on dev with headless Chrome**, reading `bills.invoice_number` back each time: (a) editing the note of a bill with a number, leaving the box alone, kept the number; (b) clearing the box stored NULL; (c) finishing an inbox card with a number stored it; (d) at 390 px wide, in English and Thai, the page did not scroll sideways and the field sat inside the form. Nothing failed, so no form change was needed.
