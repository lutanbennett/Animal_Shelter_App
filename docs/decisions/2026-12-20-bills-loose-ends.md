# Two loose ends of the bills work (2026-12-20, #bphfl t18, #hldrs t4)

**Step zero:** the delivery forms' route (`src/app/api/bills/[kind]/[id]/route.ts`) had no hold, `held_files` admitted only five record types, and `matchSlips` returned bill ids only. All three gaps were present on `main`.

## Correction

`2026-12-20-forms-hold-files.md` says the delivery forms' bill route *already answers `held: true`*. That was the wrong route: `/api/bills/new` holds, but the delivery forms file through `fileInvoicePhotos` to `/api/bills/bill/<id>` or `/api/bills/bill_inbox/<id>`. `/api/bills/new` makes a NEW card, so a delivery's photo must never go there.

## Slips (#bphfl t18)

A `flagged` result now carries `slipIds`: the other waiting slips that want one of the same bills. The screen lists each by date, payee and amount under the bills, and only from the cards the page already drew for this login. The matching rule is unchanged.

## The migration (0586)

- `held_files.record_owner_type` admits `bill` and `bill_inbox` (the words `attachments.owner_type` uses). Both checks widened; owner, grants and per-shelter scoping unchanged.
- `record_files_waiting`: `bill` asks `bills.all` (or `reports.expenses` at read), as `bill_owner_can` does at read; `bill_inbox` asks `may_see_bill_card()` (0530), because a delivery login adds to its own card but cannot select it.
- `record_file_is_held` admits `reports.expenses` at read, and `records_awaiting_document` leaves out a bill with a held photo. Proved in `supabase/harness/0586_held_bill_photos_harness.sql` (by card, with another shelter's header, and on the missing-documents list). The 0578 harness expected `bill` to be refused and now expects `bill_remittance`.

## The route and the drain

- `fileBillPhoto(..., holds)`: only a bill's or a waiting card's own photo (no `purpose`) holds, inside the catch around the Drive step, after every present check. Payment slips, clinic visit bills, delivery receipt pages and repayments keep refusing as before. The owner must exist (a bill read as the login, a card through `may_see_bill_card`) before anything is kept.
- Drain (`fileBillPhotoHeld`, rule in `held-bill-owner.ts`, tested): filed once under the held row's id, in the Bills folder for the bill's own date, purpose `bill`. Never a new card. A card finished into a bill meanwhile: the photo follows it to the bill. A rejected card: filed on the rejected card. A voided bill: filed on it. A card or bill that is gone: the drain throws, the file keeps waiting with the reason in `last_error`, nothing is dropped silently.

## Forms

`BillPhotoField` takes `holds` (default false); both delivery forms pass it. `fileInvoicePhotos` reads the hook's held count and says the photo is kept and will be filed on this bill, or on the waiting invoice. A full or expired holding area shows the route's own sentence. A Drive never connected leaves the control greyed. The bill list and the waiting card show how many photos are waiting (one `record_files_waiting` call per card, and per bill without a photo, first 40).

## Found, not fixed

- `drain-sweep.ts` lists only the `bills` and `medical` inboxes, so record files (this one included) drain on the next filing or the reconnect callback, not on the timer.
- A bill that already has a photo and also a held page does not show the waiting count on the list (it is asked only for photo-less bills).
- Lutan, 2026-12-20: *a payment slip carries a transaction ID, which would resolve duplicates.* Not built: the matching rule is outside this stream, and the ID is not read from a slip anywhere yet. For the planner to file.
