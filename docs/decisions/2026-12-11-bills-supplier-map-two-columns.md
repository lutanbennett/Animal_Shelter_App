# The converter's supplier map takes two columns, and the converter writes the review sheets and the tally (#bbase, task 3)

`scripts/bills-import-convert.mjs` only. No schema, no migration, no app code. Counts and shapes below; no supplier, amount or
description is named, because the file is financial data and this repository is public.

## Decision 1: two columns, composed, never typed

Lutan, 2026-12-11: *"I think we need two columns - supplier name and Supplier location. That will help us clean the data and also
matches our structure in the database."* `<out>.suppliers.csv` is now `location,bills,supplier name,supplier location`. The first
two are what their file wrote and how many bills it covers; the last two are what a person fills.

- `--suppliers` reads the three columns **by header name**, so column order and extra columns do not matter, and a file with the
  old single column is refused with a message naming the missing header (it would otherwise have silently taken the last column,
  which is now the location alone, as the whole account).
- The account string is **composed** with `branchLabel()` from `src/lib/suppliers/locations.ts`, the function the importer's
  catalogue uses, so the map cannot disagree with what the importer matches (`import.ts` matches by `===`). Both columns filled gives
  `"<supplier>, <location>"`; supplier only gives the supplier name; neither leaves the account empty, counts it in
  `noSupplierName`, and keeps the original text in the note as `Supplier: <text>`, as before.
- The reason this is more than tidiness: with one free-text column, keeping two branches of one shop apart depended on whoever
  filled row 180 of 270 being careful. With two, the same shop name against two location names cannot collapse into one supplier,
  and two spellings of one branch cannot split it. The tests pin both.

## Decision 2: branch_code stays out of the map

Measured 2026-12-11: only 25 of 270 strings (62 bills, 6%) carry a branch code, and the same branch is coded three different ways
(a number, a short code, and a name). The branch **name** is the reliable key. With the code null `branchLabel()` adds no
` (code)`, so the composed label is exactly the two columns joined by `", "`.

## The caveat that will bite someone

Adding a branch code to one of those `supplier_locations` rows **later** changes that account's composed label, so re-running the
same import file would then fail `accountUnknown`. The alias kept beside a matched account is the *originally typed* text, not the
previously composed label. **Branch codes go in before the import or after it is finished, never between runs.**

## Decision 3: two review sheets, `<out>.review.xlsx`

Lutan, 2026-12-11: *"the output for my review should be a distinct list of suppliers and a distinct list of supplier/locations in
two separate sheets"*. Built from the **filled** map (an unfilled map gives two header-only sheets, and the report says so).

- **Suppliers**: one row per distinct supplier name (the `suppliers` table): bills, spellings folded in, locations.
- **Supplier locations**: one row per distinct supplier + location pair (the `supplier_locations` table): bills, the **account
  label** (the exact string the importer will match) and **written as** (every original string merged into the row, newline
  separated). `written as` is the point of the review: a merge he cannot see is a merge he cannot check.
- Both sorted by bills, descending, ties by name so every run gives the same file.
- Plain on purpose: no `autoFilter` (Excel refused one as corrupt in `make-backlog-sheet.mjs`).
- It is written beside `<out>`, which is `.local/`; it is never committed or attached, and the console prints nothing from it.

## Decision 4: the corrections tally, in two groups

`<out>.report.txt` gains counts only, in **two named groups**, because a list that counts a faded till receipt as somebody's
mistake invites the whole list to be dismissed.

Could have been done differently: shops written more than one way (read from the filled map, so "not counted until the map is
filled" before then); Location holding a place; Location holding an address; rows with no date; utility bills with the month
unwritten; a TOTAL row left in the data. The receipt made it impossible: the shop's name unreadable; a utility address that cannot
be placed.

Counted from the data, not hard-coded. The Location classifier (`classifyLocation`) is text-shaped and deliberately conservative:
*unreadable* needs wording about the photograph (illegible, faded, highlighted over, cut off, not in frame, blacked out) and is
**not** applied where only the branch or company name is faded but the shop is named, because the shop is then known. A cash sale
with no vendor printed is not counted as either group: nothing was lost to the photograph and nobody mis-typed it.

**Measured 2026-12-11 against the real file, and where it differs from the brief's reference figures** (trust the run): 77 of 1,133
undated, 70 of 156 utility months unwritten, 1 TOTAL row and 11 unplaceable utility addresses all **match**. Place-only is 157 bills
(brief: 156), address-only 93 (brief: 94) and unreadable 19 (brief: 24). The brief's figures were hand-categorised; these are a
rule that can be re-run, and the differences are the borderline strings (a town with a suburb, a faded branch under a named shop).
The 44-shops figure cannot be reproduced until the map is filled (`#bbase` task 4), by design.

## Left alone

`import.ts`, the importer's matching, `--places`, and the one-column readMap for the places file. Filling the map is task 4.
