# One bill path, step 1: the schema (#bdsln)

2026-12-12. Migrations `0525` and `0526`, proven by `supabase/harness/0526_one_bill_path_harness.sql` on dev.
Layout: `2026-12-12-one-bill-path-layout.md`. Lutan's answers on the item outrank it.

## Choices made while building

- **VAT preset is `bill_kinds.vat_rule`:** `vat`, `exempt`, `medication` (ticked only when the supplier's `supplier_kinds`
  includes Vet appointment) or `none` (no preset). `none` exists because Lutan has stated rules for food, medication and vet
  treatment only, and his full list is still to come. It only presets `bill_lines.vat_applicable`.
- **The add-a-kind form on Bills settings asks for it now.** The column is NOT NULL with no default, so leaving the form
  alone would have broken it. Changing an existing kind's rule is step 2's screen.
- **The `unallocated` kind is stored archived**, so no picker offers it, and the settings list leaves it out.
- **A login cannot insert or delete bills or lines.** `save_bill()` is the only writer; a login holding `bills.correct`
  may update only the void and correction columns. The layout said insert asks the Bills activity; the function does that.
- **One standing line per stock receipt** is a trigger check, not a unique index: an index would stop a wrong bill being
  voided and entered again.
- **The report's `row_id` for a new row is the line's id**, so rows stay unique; its photos are looked up on the bill.
- **Room for image recognition:** `bills_inbox.prefill` (`{bill, lines}` as `save_bill` takes them). Confirming is finalising.
  Nothing reads or writes it yet.
- **`seed_shelter_defaults` was rebuilt from 0419**, not 0416: 0419 redefined it.

## What step 2 has to do with this

A VAT tick per line, preset as `save_bill` presets it (send `vat_applicable` to override); a way to edit an existing kind's
`vat_rule`; refusal keys `bill.*` are already worded.

## VAT (0527), agreed by Lutan after 0526

- A line's VAT is `round(price * 7/107, 2)` when `vat_applicable`, unless a person typed it (`vat_is_typed`). The rate is
  written in `save_bill` (and `src/lib/bills/vat.ts`); #regst owns moving it.
- Lines must agree with the header `vat_amount` within the larger of 1 baht and 0.5% of it. A blank header is not
  reconciled: no rule was agreed for it.
- **Step 2:** send a line's `vat_amount` only when `vat_is_typed`, or a worked-out figure becomes a typed one. The screen
  is also where lines typed net are noticed (they add up to the total less the VAT) and the VAT offered. `save_bill` does
  not detect that: it sees a shortfall and adds an Unallocated line, whose VAT can be sent with `is_unallocated: true`.
