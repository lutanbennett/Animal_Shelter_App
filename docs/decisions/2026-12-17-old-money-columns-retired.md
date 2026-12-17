# The old money columns are retired (#bdsln t17), 2026-12-17

`0558` drops `stock_deliveries.amount`, `stock_receipts.cost` and `clinic_visits.cost`. All money is on bill lines.

- **A visit still carrying a typed cost gets a bill first**, one Vet appointment line naming the animal and visit, dated the
  visit's day. So the expense totals do not move (dev: every shelter's count and total identical before and after). This covers
  the trial sample visits, whose bills are also recorded in `trial_sample_rows` so "clear the sample" removes them (Lutan: the
  sample stays whole). A shelter with no Vet appointment type uses Unallocated (dev's `demo`).
- **Cancelled and archived visits get no bill.** The expense report never counted them; their typed figure goes with the column.
- **Stock money refuses the migration** rather than being converted: there is no visit to hang it on. Dev holds none; the
  2026-12-17 production count was lanna 0, trial-1 two sample visits.
- **The sample seeder writes bills**, not a cost. The sample content still carries the figure.
- **Gone with the columns:** the typed-cost trigger, `stock_delivery_totals`, the two old refusals and their translations,
  `list-old-vet-costs.mjs`, `load-vet-invoice-bills.mjs` and the `clinic-visit-costs` read-only check.
- **Release order:** the live app reads these columns, so apply `0558` to a database only with the app that ships with it.
- **Found, not fixed:** `check-pack-sizes`, `check-stock-receipts`, `check-bills-delivery-lines`, `check-security-schema-fold`
  and `check-medical-soft-delete` fail on dev before reaching their money lines (no shelter set, or a deceased lock), and still
  name the dropped columns.
- **Not run:** the trial-sample wipe over the new bills. It was read (`0485` orders children first and the bills are recorded
  as sample rows), not executed.
