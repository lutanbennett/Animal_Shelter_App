# A receipt is never deleted; a void keeps it on the voided bill (#bphfl t3, t4)

Lutan, 2026-12-14: *"I don't think we should allow deletion from a receipt, the bill should be voided."* and *"if the bill must be voided then the whole transaction (including receipt) must be done fresh."*

## What "a void takes its receipt with it" means (settled here)
The receipt is never deleted. It stays attached to the voided bill, on file. It stops showing as a current invoice: the visit page leaves out the pages of a voided bill (`loadVisitBillPhotos` filters `bills.voided_at`, merged in #2385), so a doctor sees no invoice for a bill that no longer stands, and the replacement bill is entered fresh with its own paper. Nothing needed building for this; it is already true.

## t3, the guard
`scripts/receipts-never-deleted.test.mjs` runs in `npm test` (so in `gates.mjs` and CI). It fails if app code deletes `bills` or `bill_lines`, deletes `attachments` without naming a non-receipt owner (or a visit's report purpose), or calls an RPC named for deleting a bill or receipt. It reads source only; the database's own delete policy (`attachments_delete_perm`, 0529) still lets a card holder delete at SQL level and is not closed here.

**Found, not fixed:** `deleteJobBill` (`src/app/maintenance/bills-actions.ts`) deletes a maintenance job's bill and its photos. `maintenance_bills` has no `voided_at`, so fixing it needs a migration. It is the one named exception in the test, filed as a new task on #bphfl.

## t4 step 2, retiring the visit's own bill-purpose rows: NOT DONE, on purpose
Step zero: dev holds 1 visit-owned `purpose='bill'` attachment (and 8 bill-owned). Four things still read them: the visit page, the visit edit page, the bills list, and `expense_report` (0539 fall-through). The visit page reads them for a doctor without a Bills card, who has no other route to the invoice. Retiring them would break that view, so the work stops one step before, as the brief says. #bphfl t7 gives the card-less view; t4 is now blocked by it. No migration.
