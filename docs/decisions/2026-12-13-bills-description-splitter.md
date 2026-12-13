# The bills description splitter, and the addresses out of the public script (#blimp t27, t37)

2026-12-13. Counts only: the data is financial and the repository is public.

## Where the lines ride: a sidecar file, read by the loader

The converter writes `<out>.lines.csv` beside the import file (row, position, description, amount), as it already writes
`<out>.no-name.csv` and `<out>.vat.csv`, and `scripts/load-bills.mjs` reads it. **Chosen over a split inside the importer**
(`src/lib/bills/import.ts`) for three reasons:

- **The rule is by category, and only the converter sees the category.** The import file carries the KIND, and kinds merge
  what the rule must keep apart: Building & hardware and General supplies both become *Materials and equipment*, and the
  supplier map turns a clinic's *Meds* rows into *Vet appointment*. The importer cannot tell a list of items from a utility
  bill's commas once the category is gone.
- **The import template stays nine fixed columns.** Bills -> Import refuses extra columns, and the shelter's own uploads are
  not written in the receipt-ledger style this parser reads; splitting every uploaded description would guess at text
  nobody wrote as a list.
- **It matches what is already there.** The no-name flag and the stated VAT travel the same way, and the loader refuses to
  run without them so a file from one run is never mixed with another's sidecar. The lines file is required on the same terms.

The Import screen is unchanged: `billArgs()` takes lines only when the loader passes them.

## The splitter's rules (`scripts/lib/bills-split.mjs`)

- **Only five categories:** Meds & medical supplies, Food supplies, Building & hardware, General supplies, Vehicle. Utility
  bills, Fuel, Police protection and Unclassified never get lines: their separators carry months, meter faces or wording.
- **A separator splits only where it divides items:** `;` first; then `, `, ` + `, ` / ` in that order, never inside brackets.
  `1,240` and `cat/dog` have no space, so they never split. A level is used only when every part has its own total (`=`, or
  one of a thing at a price) or none has one: "hospital 200, lab 1,900 = 2,100" is one receipt, and splitting it would count
  the 200 twice.
- **Not items:** subtotals, totals, discounts, member and rounding adjustments, VAT, "paid by", a remark about the date, a
  label before the list ("Dog X: ...") and a heading with no figure in it ("Animal feed - ...").
- **A line takes a figure only where its own words give one:** the last `= N`, a figure ending the item, or `1 x N`. A
  quantity times a price each is never worked out. A line with no figure has no amount (blank, not 0).
- **Lines never add up to more than the bill.** A receipt whose item figures come to more (a discount off the whole) keeps
  its lines with no amounts at all. No figure is bent to fit.
- **Fewer than two items means one line,** as before.
- **The note keeps the whole description** on every bill, split or not, so a wrong guess loses nothing.

## The remainder, and which type it carries

`save_bill()` makes the Unallocated line for whatever the priced lines leave, typed with the supplier's type when the
supplier has exactly one, otherwise Unallocated (#bdsln). **Where it would be typed Unallocated, the loader puts the row's
own category back on it, and keeps the description "Unallocated".** The file's category is what the person who typed the
ledger said the whole receipt was for; without this, a food bill whose items carry no figures would leave the expense
figures under Unallocated instead of Food. It is the same restoration `2026-12-13-bill-import-lines.md` already makes for a
row that is saved whole as its remainder. A supplier's own single type is left alone.

## Stated VAT

When the receipt states VAT, each priced line is given its share (`amount x VAT / total`, to the satang), the Unallocated
remainder takes what is left, and with no remainder the last priced line absorbs the rounding. The lines therefore add up to
the stated figure exactly, which `save_bill()`'s reconciliation needs. Four split bills in the real file state VAT.

## What does not get lines: vet clinic bills naming no animal

A *Vet appointment* line must name an animal (`bill.treatment_needs_animal`), and the file names none, so the importer saves
those rows as their remainder. Their split is in the sidecar but the loader writes one line for them, as today. 153 bills.
This is `#blimp` t38, with options.

## Measured on the real file, offline (the reading t28 compares against)

Converter: 509 bills split (1,813 lines, 1,293 with an amount); 72 whose item figures exceed the bill, so their lines carry
none; 0 utility bills split. Lines per bill: 2: 181, 3: 140, 4: 80, 5: 37, 6+: 71.
Loader, through the real importer checks (`scripts/bills-import-dryrun.mjs`): 356 bills get lines (1,255 lines, 786 with an
amount); 183 of them fall short of the total and get the Unallocated line; 153 stay one line (vet, above); 0 utility.

**Against the measurement of 2026-12-12** (roughly 662 rows that are really line items): the gap is two things. 153 are the vet
bills above. About 150 more are a single item with an adjustment ("item 2 @ 105, less member 10") or a receipt-level total:
they carry a separator, which is what the 662 counted, but only one item, so they stay one line correctly.

## The property addresses (t37)

`PROPERTIES` is gone from `scripts/bills-import-convert.mjs`. The patterns come from the private `--places` file, read by
header name: `pattern` (`/source/flags`), `address-derived property`, and optional `place name to use`. A run that includes
utility bills and has no places file stops with a message naming the file; `--only general` needs none. The current entries
are in the main checkout's gitignored `.local/bills-journey-PERSONAL-DATA/`. The tests use invented addresses. Git history
keeps the old list: rewriting history was rejected on 2026-11-01, so this stops new exposure only.

Every text output (import file, no-name, VAT, unplaced, suppliers, places, report) was compared byte for byte before and after
the move, on the real file: identical. The review workbook carries a timestamp and was not compared.

## Proof on dev

The loader's SQL was run on dev for three invented bills inside one transaction that was always aborted (nothing kept, read
back as 0 rows): a short bill got its Unallocated line typed back to the row's kind; stated VAT split 4.20 + 2.80 against
7.00; a bill with no remainder reconciled 2.18 + 4.37 against 6.55. Nothing was loaded into UAT or production.
