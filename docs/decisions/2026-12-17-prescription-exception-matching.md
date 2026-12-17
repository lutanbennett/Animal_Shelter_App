# How the prescription exception report matches (#rxcap t7)

Nothing links a prescription to a bill or a delivery by id, so the report applies a rule and says it on the page
(`src/lib/management/prescription-exceptions.ts`, `/management/prescription-exceptions`).

- **Matching period:** 30 days before a course starts to 30 days after it ends, or after today while it runs.
- **Covered:** the same `medication_id` received in `stock_receipts` in that period (a promoted typed line counts).
  A receipt counts whether or not it has a bill yet.
- **A vet bill naming the animal does not name the medicine,** so it never covers a course; its date is shown beside
  the line for a person to check. Courses with no such bill sort first.
- **Which courses:** not archived, not owner-supplied, started by today, and either running or started in the last 90 days.
- **Section two:** medicine bill lines (a medicine receipt, or kind `medicine`) on standing bills of the last 90 days that
  no shelter-bought course of that medicine covers. Owner-supplied courses cover nothing. A line naming no medicine,
  or a bill with no date, is listed as unmatched. Month or year dated bills use the first of the period.
- **Not handled:** quantities (one arrival covers a whole course), a medicine entered twice under two names, a bill
  waiting in the inbox (not yet a bill).

## Who opens it

No new card (no migration in this stream). The route asks `bills.all` plus, at Read, `medical.prescriptions`,
`resident.record` and `stock.delivery` or `stock.purchasing` (`requiresAlso`), because a login missing one would read
empty lists and see false exceptions. So a single card may not open it; a combination of cards does, and Admin always.
