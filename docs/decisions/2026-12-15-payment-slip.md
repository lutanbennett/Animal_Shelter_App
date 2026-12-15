# A bill can carry a payment slip, kept apart from its tax receipt (#bphfl t5)

Lutan, 2026-12-14: the Director sometimes loses the tax receipt but always has a payment screenshot.

## Shape
- **Purpose `payment_slip`** (`0542`), a third value beside `bill` (the tax receipt or invoice) and `report`. Named for what the file is, not for what it is used for. `record_attachment()` allows it on owner type `bill` only, and the table constraint says the same, so a slip can sit nowhere else.
- **A slip is never a receipt.** `expense_report()` counts and returns receipts of purpose `bill` only; a new column `payment_slip_count` is the separate proof-of-payment signal. That is a signature change, so 0542 drops and recreates the function; its one reader is the Expenses page and its export.
- **Cards unchanged.** Uploading asks `bills.all` through `bill_owner_can()`, as the bill's other pages do; the button asks `can(perms, "bills.all")`. No policy was touched.
- **The visit's invoice view shows no slip.** `0540`'s arm for visit-only logins requires `purpose = 'bill'`, and `loadBillPhotos` filters on it, so a login that opens a visit sees invoices and never a slip.
- **Screens.** The bill (Bills list) shows its pages and, under them, a separate "Payment slip" block with its own add button. Expenses shows "payment slip filed" under "no receipt" for a bill that has a slip and no receipt.
- The upload route takes `?purpose=payment_slip`, refused for anything but a `bill` owner; the file goes through the same Drive path.

## Proof
`scripts/prove-payment-slip.mjs` (rolled back): a slip is refused on a visit; a report is refused on a bill; `record_attachment` raises `attachment.purpose_invalid`; a bill with one receipt and one slip reads 1 and 1; a slip alone reads 0 receipts and 1 slip.

## Found, not fixed
Added as #bphfl t9: the Expenses CSV export and the printed bill do not show the slip, and the Director's existing screenshots (t6) are not yet filed as slips.
