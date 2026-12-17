# The expense report reads bills only (#bdsln t17)

`expense_report` no longer reads `stock_deliveries.amount`, `stock_receipts.cost` or `clinic_visits.cost`: the bill lines are the
money (decided on `#bdsln`, 2026-12-12). The columns are not dropped here (`#bdsln.t18`): other screens still read some of them.

`scripts/count-old-money-columns.mjs --env test|uat|production` counts, per shelter, rows with a value and no bill line. On test,
2026-12-17: `lanna` 0; `demo` and the trial and proof shelters 2 each, all vet visit costs. A before and after of the report, run as a
login holding only View expenses and rolled back, showed `lanna` unchanged and exactly those visit rows gone.

The merge waits on the planner's production count. If it is not zero, those rows leave the Expenses totals until they are
re-entered as bills.
