# A receipt series can be corrected until a receipt is issued under it (#rcpsx)

**Date:** 2026-12-01 · **Migration:** `0462_receipt_series_correctable.sql` · **Item:** `#rcpsx`

Lutan, on the receipts work of 2026-12-01: *"Can you also add a backlog item to work out how we could change it after
it's set if it was a mistake"*.

## Why the rule was wider than its reason

`product_admin_set_shelter_receipts` (0419) refused any change to a shelter's series, and said why: *"A series already
issued under must not change: receipts carry its letters."* But it tested whether a series had ever been **set**
(`v_old is not null`), not whether anything had been **issued**. Measured: the counter row is made at `next_value = 1`
(0416, 0419), and the only thing that moves it is `issue_donation_receipt()` (0395, `set next_value = next_value + 1`),
which also writes the `donation_receipts` row. So a shelter that typed the wrong letters and has issued nothing was
refused by a rule protecting documents that did not exist.

## What 0462 does

- A changed series is **still refused, with the same message**, if either signal of issuing is present: a
  `donation_receipts` row of that shelter whose number is the old letters plus seven digits, or the old counter moved off 1.
  Both are checked so that neither alone has to be trusted.
- Otherwise the letters change. Every other guard stays: product admin, aal2, capital letters, and another shelter
  holding the letters. That last check now also looks at `receipt_counters`, not only `shelters`, because the counter's
  `insert … on conflict (series) do nothing` would otherwise silently leave the shelter with no counter of its own.

## The old counter row: deleted

`receipt_counters.series` is the table's **primary key**. Left behind, the unused row (at 1, nothing issued) would hold
the letters for nobody, and a later shelter choosing them would get no counter: its insert would silently do nothing and
its first receipt would fail with "Receipt counter … is missing". Moving it is the same as deleting it and making a new
one, which the function already does. So it is deleted, only when `next_value = 1` and it belongs to this shelter.

## Boolean, not the counter

`product_admin_shelters()` gains `receipt_series_correctable boolean`: true when a series is set and nothing has been
issued under it, the same test the setter uses. A raw counter would invite arithmetic in the screen, and the rule belongs
in the database.

## Not built: the already-issued case, which is Lutan's

Two questions, one sentence each:

1. If receipts **have** been issued on the wrong letters, should those receipts stand as they are and only new ones use
   the corrected letters, or should they be reissued?
2. Either way, should a receipt be findable later by the old number printed on it?

## Evidence

`supabase/harness/receipt_series_correctable.sql`, run on dev with `node scripts/run-harness.mjs`, asserts both
directions. Its issued case moves the counter, not a receipt row (a row needs a donation behind it); the receipt-row test
is the second, independent signal and is not separately exercised.
