# A meter reading is filed under the month the bill covers (#mtred t6)

The bill form, the import and the loader dated a reading by the bill's date, so a bill paid later sat in the wrong month on /bills/utilities (45 of 52 electricity readings, measured 2026-12-27).

- **Date: the last day of the covered month**, matching how production was corrected. No covered month: the reading's written date (import and loader only), then the bill date, then today (form only). The covered month also wins over a written read date in a description; the description keeps that date. An opening date after the filed date is dropped, because the table refuses a start after its end.
- **Two bills for one meter and month: refused, not kept both.** The report shows one reading per meter per month, so a second would be hidden even with a different date, and keeping both on the same date needs a migration. The bill form checks before anything is written and says so; clearing the reading fields still saves the bill. A reading belonging to the bill being corrected, or to a voided bill, is replaced. The form inserts or updates by id, never upserts.
- **Import:** the second reading is skipped and counted in the existing message (its bill is still added). **Loader:** two rows of one file clashing stop the load naming both rows; a clash with a reading already in the database now fails the whole load on the unique index (it used to be dropped silently).
- **Found, not fixed:** /bills/utilities also shows the readings of voided bills (no cost under them).
