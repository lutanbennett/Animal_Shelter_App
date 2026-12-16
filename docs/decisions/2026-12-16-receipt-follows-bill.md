# A receipt follows its bill: old job bills void, and the visit stops keeping its own copy (#bphfl t8, t4; migration 0545)

Lutan, 2026-12-14: *"if the bill must be voided then the whole transaction (including receipt) must be done fresh."* Nothing is ever deleted (t3).

## What "goes with it" means in rows
The receipt is **owned by the bill**. A voided bill keeps its attachment rows, and they stop being shown or counted because the bill is voided. No row is deleted, no Drive file moves.

## t8: maintenance job bills
`maintenance_bills` gained `voided_at`, `voided_by`, `void_reason`. Its UPDATE was revoked from authenticated in 0532, so the one door is `void_maintenance_bill(job, bill, reason)` (security definer, asks `maintenance.bills`, the activity the old delete policy asked; voids once only). `expense_report` and `maintenance_job_cost` leave a voided row out; the job page lists only live ones. `deleteJobBill` became `voidJobBill`; the guard test's exception entry is gone. The reason is fixed text ("Voided from the maintenance job"): the confirm dialog takes no typed reason, and old job bills have no list page to void from.

## t4: the visit's own copy
For each visit-owned `purpose='bill'` row on a visit that a live bill's lines name: each such bill gets its own attachment row at the same Drive file (unless it already has one), then the visit's row takes the new purpose `retired_bill`. **Moved, not dropped:** the row survives, every reader that asks `purpose='bill'` stops seeing it, and `record_attachment` cannot create the value. Dev: the one row (a proof file, two live bills) now has two bill-owned rows and one retired visit row.

**Left alone, on purpose:** a visit-owned row on a visit no live bill names. It is the only pointer to that paper and a doctor's only route to it, so the four readers keep their visit-owned read as the fallback for those. The doctor's view is unchanged: the visit page and (now) the visit edit page show the pages of the live bills naming the visit through `visit_bill_ids`, which a card-less doctor can already open (0540/0541).

## Found, not fixed (for the planner)
- A row on a visit whose bills are **all voided** stays visible on the visit; hiding it would need a rule about what a voided-only visit should show. Not decided here.
- The fixed void reason on old job bills; a typed reason needs a dialog that takes input.
