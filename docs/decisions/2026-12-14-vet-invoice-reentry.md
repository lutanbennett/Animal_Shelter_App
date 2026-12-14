# Three vet bills written from their own invoices (#bdsln t13)

2026-12-14. `scripts/load-vet-invoice-bills.mjs`, run against production for the three Novel
invoices of 15 October. **It is the first working example in this repository of a document being
read and the records being written from it** — the shape `docs/decisions/2026-12-14-document-first.md`
describes, on real paper, with no model involved: the invoices were read straight off the Pi Drive
mirror.

## What it did

Three bills, twelve lines, 9,370 baht, VAT zero throughout, each line naming the animal and its
visit. The three visits' typed costs were then cleared and each invoice pointed at its bill.

## Four things worth not re-deriving

- **Every line must name the visit, not only the vet-fee line.** The database forces an animal
  onto the `vet_appointment` kind alone (`0526:273`), but a visit's cost is the sum of the priced
  lines that name it (`0533`). A bill where only the fee line named the visit would show Tia's
  visit as having cost 360 instead of 5,260, and the old typed figure would never be replaced
  because nothing claimed it. The script sets both on every line, and says so in its header.
- **The kind's VAT rule ticks a box; it never computes an amount.** A line's `vat_amount` is only
  ever what is typed (`0527:108`). Novel's invoices state VAT of 0.00 — it is the CMU teaching
  centre — so the lines are written as carrying none rather than left with the kind's *Has VAT*
  preset ticked over an amount nobody typed.
- **The card rule holds through a script.** It writes through `save_bill()`, which asks
  `has_permission('bills.all')` before anything else, so a login that could not enter a bill by
  hand cannot have bills loaded as it.
- **It refuses rather than guesses.** A kind, supplier, animal or visit that is missing or
  ambiguous stops the run; so do lines that do not sum to the invoice total, in **either**
  direction — an invoice read in full leaves nothing over, so a shortfall is a misreading to fix,
  not an Unallocated line to accept. And a visit that already carries a priced line is skipped,
  which is `#obvst.t2`'s no-duplicates rule applied: whichever document arrives second attaches
  rather than creating a second record.

## Where the data lives, and why it is not here

The invoice figures are in `.local/`, which is gitignored. **This repository is public**, and the
file holds a shelter's financial detail. The script takes the file's path as an argument and the
repository holds none of it.

`--finish` does the two things the load itself does not: clear the visit's typed cost, which has
already stopped counting but would otherwise sit in the record looking like a second payment, and
point the invoice at the bill as well as the visit.

## What this leaves open

The two pointers at one Drive file were an interim. Lutan settled the end state the same day: the
receipt belongs to the **bill**, and the visit shows the bill's rather than owning its own
(`#bphfl.t4`). Nothing can go missing meanwhile, because no screen deletes a receipt (`#bphfl.t3`).
