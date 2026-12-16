# The converter writes a whole-bill discount as a minus line, only when the receipt confirms it

`#bdisc` t5.

- A Discount line is written only when every item is priced, the items come to more than the bill, the text speaks of a discount, and the receipt's own words confirm the difference: the stated figure or figures (give or take a named rounding), or a gross or subtotal equal to the items. Otherwise the lines stay unpriced, as before. Nothing is computed from a percentage.
- The lines sidecar gains the `kind` column (`Discount`). The description of the whole receipt stays in the note.
- A negative bill total is taken by the row checks only for a row whose lines carry a `deposit_bill` link (`settlesDeposit`), the schema's own condition. The Import page's CSV cannot carry that link, so it still refuses every minus. The converter still refuses a minus amount in the shelter's spreadsheet: it has no way to name the deposit.
- VAT stays null on the discount line (t4 open). `spreadVat` now takes each item's share of the items' own total, so a stated VAT still adds up and never makes a line's VAT negative.

## What the VAT check does today (measured on dev, rolled back)

Made-up bill: items 200 and 50, discount -25, total 225, printed VAT 14.72.

| How it is saved | Result |
|---|---|
| Printed VAT, no typed line VAT (what the bill form sends by default) | refused `bill.vat_not_reconciled` |
| Printed VAT spread over the items (the loader) | saves |
| No printed VAT | saves; line VAT adds to 16.35, more than the bill holds |

The first row is a limit of the form, recorded on `#bdisc` t4.

## Measured on the shelter's spreadsheet (counts only)

185 rows with an amount mention a discount (1,134 rows read). 89 now get a Discount line and add up to the total. 2 are already net and add up with no line. 10 are priced and short of the total (loads with an Unallocated remainder, discount not shown). 29 have unpriced items, 13 overrun without confirmation (lines unpriced), 40 are one line, 2 are Unclassified, which is never split. All load at the right total. None of the 89 states a VAT figure.
