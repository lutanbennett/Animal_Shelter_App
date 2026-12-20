# A slip's own transaction ID is the duplicate key (#bphfl t16, migration 0590)

Lutan, 2026-12-20: the reference decides whether two slips are one payment, and a person confirms; nothing is dropped silently.

## Where it lives
`attachments.slip_ref` (tidied) and `slip_ref_both_reason`, on the slip's own **file row**. A waiting slip's files (owner `bill_inbox`), an attached slip's (`bill`) and a repayment's (`bill_remittance`) are all `attachments` rows, and attach / make-a-bill only change `owner_type` and `owner_id` on the same row, so the reference **follows the slip with no code**, and one rule covers all three places. A column on `bills_inbox` would have needed copying at attach and would not have covered a repayment.

## One tidied form
`public.normalize_slip_ref()` (SQL) and `normalizeSlipRef()` (`src/lib/bills/slip-ref.ts`): strip everything but letters and digits, upper-case, and for Kbank's shape (12 digits, 3 letters, 4 to 6 characters) read O, I, L as 0, 1, 1 in the digit positions. `scripts/lib/slip-ref.test.mjs` holds the TypeScript form to `fixKbankId` in `scripts/lib/slip-parse.mjs` (now exported) and to the SQL function's own examples, which `supabase/harness/slip_transaction_ref.sql` asserts.

## Not unique, on purpose
A unique index would refuse a real slip whose ID was mistyped as another's. Instead `set_slip_ref()` and `mark_bill_card_slip()` raise `bill.slip_ref_duplicate` unless the person chose **Keep both**, which stores `slip_ref_both_reason` on the second slip and shows "kept both on purpose" beside it. Per shelter (`attachments.shelter_id`); an index `(shelter_id, slip_ref)` serves the lookup.

## Who may learn what
`slip_ref_check()` asks a Bills card (`bills.all` or `bills.record`, what marking asks). It returns kind, id, date and amount **only** for a holder the caller may open (`may_see_bill_card` for a waiting slip, `bills.all` for a bill or repayment); otherwise only that the payment is recorded. `slip_ref_holders()` is not granted to logins.

## The doors
- **E-mail arrival:** nothing is typed yet, so nothing is compared; expected. The check runs when the ID is typed.
- **Marking** (`mark_bill_card_slip`, new `p_ref`, `p_keep_both`; the old three-argument function is dropped), **attaching** and **making a bill** (the row keeps its reference), **adding a slip to a bill** and **paying back** (`BillPhotosSection`, `OwedView`: after upload, `set_slip_ref`): covered.
- **Held-file filing** (`drain-held.ts`): holds only a bill's or card's own photo, never a slip (`upload.ts`), so no slip passes this door; nothing to cover.
- Unmarking a slip clears its reference.

## Bulk load
The loader writes `slip_ref` with the slip file and asks `slip_ref_exists(shelter, ref)` (service role only) first, so a second run adds nothing (proved in the harness with invented rows). No real slip was loaded. Slips with no reference are untouched: no backfill, no nagging.

## Found, not fixed
`slip_ref_check`'s waiting holder shows its card date and amount, not its payee; fine for the panel. The link goes to the page (`/bills`, `/bills/list`, `/bills/owed`), not to the single row.
