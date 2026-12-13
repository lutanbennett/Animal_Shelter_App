# Maintenance job bills are bill lines (#bdsln step 5)

2026-12-13. Migration `0532`, proven by `supabase/harness/0532_maintenance_bill_lines_harness.sql` on dev and a driven browser run.

- **A job bill is one bill with one Maintenance line carrying the job.** `save_bill()` is still the only writer. The job link stays optional, and survives a
  reviewer changing the line's type between Maintenance and a plain type such as Materials.
- **A recorder's card keeps the job** in `bills_inbox.maintenance_id`; the review form starts the line on it.
- **Job cost is old `maintenance_bills` rows plus standing bill lines naming the job.** Nothing is copied or moved, so no row can be counted twice by the app:
  a purchase is in one table or the other. A person re-typing an old bill on the new path would count it twice; the old row is on the same list and can be deleted.
  Proven on dev: cost 111 (old) -> 836.68 with a direct bill -> 1,086.68 with a finalised card -> 361 when the direct bill was voided.
  `expense_report` is unchanged: it already reads the two tables separately.
- **A line with no price does not replace the typed cost.** A free one (0) does.
- **Old rows** stay, can still be deleted with `maintenance.bills`, and take no insert or edit. Step 9 counts what is left on production.
- **`maintenance.bills` is not retired.** The layout puts that in step 9; until then it only governs the old rows.
- **`bills.all` may now read old job bills.** Without this a Correct bills holder (no `maintenance.bills`) saw a job total short of the old rows.
- **Deleting a job keeps the money.** `bill_lines.maintenance_id` is now `on delete set null`; before, a billed job could not be deleted.
- **Found, not fixed:** a Correct bills holder cannot see the photos of an old job bill (`bill_owner_can` asks `maintenance.bills`). Gone with step 9.
