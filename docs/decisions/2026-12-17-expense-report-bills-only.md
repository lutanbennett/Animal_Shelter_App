# The expense report reads bills only (#bdsln t17)

`expense_report` no longer reads `stock_deliveries.amount`, `stock_receipts.cost` or `clinic_visits.cost`: the bill lines are the
money (decided on `#bdsln`, 2026-12-12). The columns are not dropped here (`#bdsln.t18`): other screens still read some of them.

`scripts/count-old-money-columns.mjs --env test|uat|production` counts, per shelter, rows with a value and no bill line. On test,
2026-12-17: `lanna` 0; `demo` and the trial and proof shelters 2 each, all vet visit costs. A before and after of the report, run as a
login holding only View expenses and rolled back, showed `lanna` unchanged and exactly those visit rows gone.

## The trial sample stays whole

Production, 2026-12-17: `lanna` 0; `trial-1` 2 sample vet visit costs. Lutan: "it all needs to stay in situ, no point having half
a record". So the seed now gives each costed sample visit a bill with a line naming it, and the migration backfills the recorded
sample visits of existing trial shelters (idempotent, never `lanna`). Both register the bill and line in `trial_sample_rows`, so
the sample wipe removes them. The typed cost stays on the visit: the cashflow and dashboard pages still read it. A trial shelter
with no vet appointment bill kind (two old ones on dev) is given one. `demo` and `proof-b` are not trial shelters and are left.

The merge waits on the count reading 0 rows that would leave a total after the migration.
