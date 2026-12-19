# 2026-12-19: the invoice number on bills (schema half, `#invno` t1)

Migration `0579_bill_invoice_number.sql`; harness `supabase/harness/0579_bill_invoice_number_harness.sql` (`HARNESS OK invno` on dev, rolled back).

**Step zero.** Nothing named `invoice_number` or `invoice_no` existed in migrations or `src/lib`; no decision file; the gap was there.

## What shipped

- `public.bills.invoice_number text`, nullable. Plain text: numbers carry letters, dashes, slashes and leading zeros.
- A **non-unique** partial index `bills_invoice_number_idx (shelter_id, invoice_number, supplier_id) where invoice_number is not null`. It serves "this number in this shelter" and "this supplier's number" (the leading columns carry the first, all three the second).
- `save_bill()` restated whole from **0570's** body (the live one: 0570 is the last migration that redefines it; `0574`-`0578` do not touch it). Three additions only: a `v_inv_said` flag, a trimmed `v_inv`, and the column in the insert and the update.

## Rules, and why

- **Optional, never unique, never refused** (Lutan, 2026-12-19: *"It should be an optional field to allow for hand written receipts."*). No constraint, check or trigger. A blank, a repeat or a missing number saves. **A future stream must not tighten this.** If search or reconciliation would be easier with it always filled, make it easier to fill.
- **No unique constraint** because the historical receipts carry blanks, repeats and typists' errors; a constraint would fail the 977-bill load on the first one and refuse honest re-entry. Duplicates are caught by a **warning** read, and `bills.duplicate_of` records the outcome.
- **Edit semantics:** key absent = left alone (so today's form cannot wipe a number); key present and blank or spaces = cleared to null; otherwise trimmed.
- **Nothing else had to change.** `bills` is granted `select` table-wide to `authenticated` (0526), and `finalise_bill_card` (0529) passes `p_bill` whole to `save_bill`, so the inbox path carries the key too. The views that read bills lines (`maintenance_job_cost` etc.) do not list bill columns. So **batch 2 needs no migration.**
- The warning needs no new function: an ordinary query does it (below).

## Specification for `invno-form` and `invno-import` (app only)

- **Payload key:** `invoice_number` (string or null) inside `p_bill` of `save_bill(p_bill, p_lines)`. Omit it to leave an existing bill's number alone; send `""` or `null` to clear it. The same key goes through `finalise_bill_card`. `billArgs()` in `src/lib/bills/import-bill.ts` should add it to the bill object only when the import row has one.
- **Read it back:** `select invoice_number from bills` (or `select *`); no view change.
- **Look a bill up:** `bills` where `shelter_id = <shelter>` and `invoice_number = <text>`, optionally `and supplier_id = <supplier>`. For a case-insensitive or partial search use `ilike`; the index serves the exact match only. Trim the typed value before comparing.
- **Warning ("this supplier already has that number"):** on save, query `bills` for the same `supplier_id` and `invoice_number`, excluding the bill being edited and voided bills (`voided_at is null`); if any row comes back, show the warning and still allow the save. Never block.
- **Both forms and the importer treat the field as optional.** Where a bill is later found to repeat an earlier one, record it in `duplicate_of`.

## Typed versus read off a document (deliverable 6)

Checked how bills record this today: **they do not.** Nothing on `bills` or `bill_lines` says whether a value was typed or read off the photograph (`vat_is_typed` on lines is about VAT only). **Recommendation, not built:** when extraction lands, add one `provenance`-style record (per bill, per field: `typed` / `extracted`, plus the document id) rather than a flag per column, and have an extraction re-run skip any field marked typed. Inventing it for one column now would be a scheme the other columns then have to be fitted to. For `invno-form`: the field's own edit is what a later model must not overwrite, so keep the original document attached (it already is).

## Not done / left

- Production apply: `0579` is additive (a nullable column, an index, one function restated); apply it before the batch-2 code deploys. Not applied to production here.
- Release note `n/a`: nothing on screen changes.
