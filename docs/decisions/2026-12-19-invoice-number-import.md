# 2026-12-19: the invoice number in the bill import, converter and loader (`#invno.t4`)

Spec: `2026-12-19-invoice-number-schema.md`. No migration.

**Step zero.** No path carried the number (`invoice` appeared nowhere in the importer, converter or loader); the gap was there.

## What shipped

- **App import template.** `invoice_number` is an *optional* column (`BILL_IMPORT_OPTIONAL_COLUMNS`). The required nine are unchanged, so every file people already hold loads exactly as before; a file may carry the column, blank per row. The downloadable template now has it, with help text on the import page. Blank means none; the row is never refused for it, and a repeat is never refused.
- **`billArgs()`** adds `invoice_number` to `p_bill` only when the row has one (an absent key leaves a bill's number alone).
- **Converter** (`scripts/lib/bills-invoice.mjs`) reads a number only after a label: Receipt/Invoice/Tax invoice/Bill + No./Number/# (English) and the Thai receipt and tax-invoice "number" labels. It is written as a tenth column on the import file. The description keeps its text.
- **Never a guess.** Ignored after a label: a date, a decimal amount, a Thai phone number, a bare year, anything under three characters (an item's "Receipt No. 2" inside a list), anything with no digit. The bare Thai word for "number" alone is not a label, because it also heads street addresses. Two different numbers on one row is `ambiguous`: left blank and counted; the same number twice is one.
- **Lines sheet.** `invoice_number` is an optional column of the lines sidecar (`LINE_OPTIONAL_COLUMNS`). It belongs to the bill: every line that names one must name the same, and the row's own must agree. **A disagreement refuses that row by its number (nothing picks one).** The converter does not write it there; it exists for hand-made sheets, and for each half of the two-invoice rows (`#blimp.t54`) when that task is built.
- **Loader** writes it through `billArgs`; a run without numbers is unchanged. The dry run reports `billsWithAnInvoiceNumber`, `billsRepeatingASuppliersNumber` and `invoiceNumbersRepeatedBySameSupplier` (repeats within the file for one supplier, counted, never refused). It does not look at bills already in the database; the form's warning (`invno-form`) is where that is asked.

## Measured on the real converted file (counts only), 2026-12-19

1,133 rows: **37 got a number, 11 ambiguous, 1,085 none.** 62 rows contain a receipt/invoice label word at all, so about 14 label a number the rules decline (words, short or date-like). No number repeated. Nothing from the file is recorded here.

## Round trip

`supabase/harness/0579_bill_invoice_number_harness.sql` re-run on dev: `HARNESS OK invno`. The loader hands `p_bill` to `save_bill()` whole, so the key rides through; the unit tests cover the key reaching `p_bill`.

## Not done

Production load, the form, search and inbox (`invno-form`), the two-invoice split.
