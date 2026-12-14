# The bills converter reads the private supplier description rules (#blimp t41, t43)

**Date:** 2026-12-14. **Stream:** `claude/bills-converter-rules`. Counts and totals only: the data is financial and the repo public.

## t41: `--rules`, applied at the rule's own location

The private rules file (`supplier-description-rules-*.json` in the main checkout's `.local/`) was written on 2026-12-11 and never
read by any script, so its bills stayed quarantined. `scripts/bills-import-convert.mjs --rules <file>` now reads it (`readRules`):

- A rule is `{ "when": { "location", "description" }, "supplier", "bills"? }`. `description` is a `/source/flags` pattern, read by the
  same `patternOf()` as the `--places` file, because that is how the rule was written (as a bare string it matched nothing).
- A **general** bill whose Location is exactly `when.location` and whose Description matches is named `supplier`, **before the map is
  asked**: the location alone was quarantined because one location text holds more than one supplier, and the description is what
  tells them apart. Utility bills are never touched. The first matching rule wins.
- **Scope: at its location, because the rule names one.** Leaving `location` out of a rule makes it match anywhere, so widening it is
  an edit to the private file, never to this script. The report prints both figures for every rule, so the choice can be made from
  the numbers: on the real file **15 bills, 237,924.00 THB at its location; 30 bills, 353,024.00 THB anywhere**. The rule's own
  `bills` figure says 24; the report prints that beside the 15 rather than trusting it.
- Anything unreadable is **refused**, not skipped: not JSON, not an array, an unknown key (so a `kind` someone adds expecting it to
  work is not silently ignored), no description or supplier, a blank location, a pattern that does not compile, or the no-name
  marker as a supplier (that is the map's job).

Measured on the real file, before and after, with the filled map and the places file: named **748 to 763**, quarantined **197 to
182** (620,643.75 to 382,719.75 THB), needing a person **292 to 277**. Exactly 15 rows of the import file changed, in the account
column only.

### The dead map row: reported, not edited

A named map row whose location text is on **no row of the file** names nothing. `deadMapRows()` checks every row read, the
held-back kind included, so `--only` cannot make a live row look dead, and `report.txt` warns with the map's own `bills` figure
(kept beside the map in `map.listed`, not in its entries, so every caller of `readSupplierMap` reads what it always did). On the
real file: **one row, 24 bills by its own count**, which is the gap between the map's 772 and the converter's 748. The map is
Lutan's private file, so it is filed as `#blimp` t45, not edited; the rule's scope question is t44.

## t43: the review sheet labels dispositions instead of folding them

`supplierBills()` passed quarantined and no-name entries with no name, so `reviewSheets()` grouped them all into one nameless
supplier (229 bills on the real file). Of the two shapes offered, **labelling** was chosen over leaving them out: the Suppliers sheet
then still adds up to every general bill the map answered (977 before and after), which leaving them out would lose. Each
disposition is one row, `(quarantined)` and `(no name on receipt)`, sorted **after** every real supplier, with no account label on
the locations sheet. The tally's "shops written more than one way" excludes them by their disposition rather than by a blank name.
A rule's bills appear as their supplier, written as `<location> (description rule)`, and are taken out of the quarantined row.
