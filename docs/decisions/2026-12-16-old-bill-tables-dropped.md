# The old bill tables are dropped (#bdsln step 9, t11 and t10), 2026-12-16

`0551` drops `general_bills`, `utility_bills`, `maintenance_bills` and `void_maintenance_bill`, retires
`bills.general`, `bills.utilities` and `maintenance.bills` (each replaced by `bills.all`, which every card that
granted one already grants), and moves every reader onto `bills` and `bill_lines`.

- **It refuses rather than loses.** A live old row with no counterpart raises and nothing is applied. A counterpart is a
  standing bill with the same shelter, date and amount, matched one for one; a job bill matches a line on the same job with
  the same amount. Before a release applies it: `node scripts/count-old-bill-rows.mjs --env production` (and `--env uat`).
  If the number is above zero, re-enter those rows as bills, or void them, then release.
- **Rows a person voided are not counted and go with the table.** They are in no total. `audit_log` keeps their history.
- **Photos and meter readings of a matched row move** to the bill and its line. Photos of voided rows stay as attachment rows
  that nothing shows; no Drive file is touched.
- **t10 is fixed by the card, not by a role.** A job bill's photos are owned by a bill, which asks `bills.all`; Correct bills
  grants it.
- **Not dropped:** the money columns on records that are not bill tables (`stock_deliveries.amount`, `stock_receipts.cost`,
  `clinic_visits.cost`), which the expense report still reads for figures entered before the one bill path. Filed as `bdsln.t17`.
- **Checks deleted** with their subject: `prove-bills-sites-schema`, `bills-rekind-by-supplier`, `check-maintenance-bills-page`.
