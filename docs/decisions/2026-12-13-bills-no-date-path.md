# The by-hand path for bills with no full date, and the quarantine reconciliation (#blimp t20, t31)

**Date:** 2026-12-14 (named for the brief's date, 2026-12-13) · **Branch:** `claude/bills-no-date` · **No migration.**
Counts and totals only in this file: the data is financial and the repo is public.

## What happened to an undated row before this change

`load-bills.mjs` **loads it, undated, never on a guessed day.** The converter passes month-only (`08/2024`), year-only (`2024`),
`not legible` and day-and-month (`24/11`) through as written, and the importer's `importDate` (`src/lib/bills/date-precision.ts`,
0511) files them as `month`, `year` and `none` precision; `24/11` becomes `none` with its text kept in the note. A blank date cell is
written `unreadable` by the converter, so it is filed `none` too. **What was missing was any way for a person to supply the date.**

## The choice: (a), a sidecar a person fills, read back on the next run

The converter writes `<out>.undated.csv`: every emitted row whose Date is not a full day, with the row as written (line, date as
written, shape, destination, category, amount, description, location) and a blank **date to use**. A person fills it from the
photograph and passes it back with `--dates`. It is the same round trip `--suppliers` and `--places` already use.

- **A filled cell takes** a day (`dd/mm/yyyy` or `yyyy-mm-dd`), a month (`mm/yyyy` or `yyyy-mm`) or a year, Gregorian, 2020 to 2030.
  **`(cannot be dated)`** records that somebody looked and could not; the row keeps what it had and stops counting as "needs a person".
- **A fill may narrow a date, never widen it** (a month row cannot be filled with only a year).
- **It is checked against the file, line by line.** A line that now has a full date, a line whose "date as written" differs, or a line
  the file does not import, refuses the whole run: an undated sheet from another copy of the spreadsheet must not date the wrong bills.
  A Buddhist-era year (`2568`) is refused with the Gregorian one in the message, never converted silently.
- **What was filled is carried into the next copy of the sheet**, so re-running never throws a person's work away.
- **A row nobody has dated still imports**, at the precision written. That already keeps it out of the dated monthly totals (the
  expense report reads only dated rows and counts the rest separately: `2026-12-10-bill-date-precision-app.md`), so holding the rows
  back would only lose money from the books without making anything more truthful.

**Why not (b), load with a flag and fix on the Bills screen:** a later fix needs the screen to allow a date change on a loaded bill,
and the loader refuses a second run into a shelter that holds bills, so anything dated after the load is dated by hand, one at a time.
The sidecar does it before the load, in a spreadsheet. **(c)** adds (b)'s screen work for no gain while the sheet covers every shape.

**Month-only rows:** kept as month precision (`bill_period` = the first of the month, `bill_date` null). **No row is given an
invented first day**; 0511 holds the month truthfully, so the "approximate first day" the brief allowed was not needed.

## The supplier map's `disposition` column, which the converter never read

The filled map (`suppliers-YOUR-NAMES`) records two answers in a `disposition` column: `quarantine` (173 bills' worth of rows) and
`no-name-on-the-receipt` (32 bills). The converter read only the `(no name on receipt)` marker in the supplier-name cell, so **the 32
would have loaded as untagged, in the queue, instead of flagged as settled** (0517's meaning). It now reads the column: blank, either
value, or a refusal for anything else, for a named row with a disposition, or for either value with a supplier location. A quarantined
row still imports with no supplier, as Lutan designed it; it is now counted as quarantined rather than "not looked at".

## t31: the reconciliation, measured 2026-12-14 on the real file

`report.txt` gains a reconciliation section, counted from the rows. Run on `shelter-receipts-2024-2026` with the filled map and the
places file:

| Pile | 2026-12-11 figure | Measured | Why it differs |
|---|---|---|---|
| The file | 4,631,478 THB | 2,315,738.85 THB | **The old total counted the spreadsheet's TOTAL row**, which is the sum of every bill: 2 x 2,315,738.85 = 4,631,477.70. Every share quoted against it was half the true share. |
| General: named | 785 | 748 | The map's own `bills` column sums to 772 for named rows; **one named row (24 bills by its own count) has a location text that appears nowhere in the file**, so it can match nothing: 772 - 24 = 748 exactly. It is most likely the description rule's result (below) written as a map row. The 785 itself was not reproducible from the map. |
| General: no name on the receipt | (in Ad Hoc) | 32 | Read from the `disposition` column now. |
| General: quarantined | 173, 288,339 THB, 6.2% | 197, 620,643.75 THB, 26.8% | 173 + the description-rule bills. The share is of the true total. |
| General: still open | 19 | 0 | Every row of the map now has an answer. |
| Utility: no property | 11, 13,465 THB | 11, 13,465.12 THB | Agrees. |
| No full date (t20) | 117 | 117, 120,866.32 THB | Agrees in total. **The brief's parts were wrong**: 77 not legible + 33 month + 6 year + 1 day-and-month = 117; there is **no blank** date in the file. |
| Needing a person, supplier side | 184 | 208, 634,108.87 THB | 197 + 11. |
| Needing a person, whole file | (not measured) | 292, 722,793.19 THB, 25.8% of bills, 31.2% of money | Supplier side plus the 117 undated, 33 of which are on both sides and counted once. |

**The 173 vs 175 kind:** two utility water bills share a Location text with a quarantined general bill. The reconciliation counts
quarantine on general bills only, so they are not in the 197; they are utility bills with a property.

**The description rule** (`supplier-description-rules`, private) names a supplier from a bill's description at one location. **No
script reads it.** As written it matches **15 quarantined bills, 237,924 THB, not 24 and 334,645**; the same description pattern
matches 30 general bills across all locations. Until a script applies it, the quarantine is 197 rather than 182. Reported to the
planner; added as `#blimp` t41 with options, not built here. Dating the 117 from their photographs is t42.

## What this does not do

- Loads nothing into UAT or production (the UAT run is the morning's, by Lutan's choice).
- Does not change the tally of what had to be fixed (`tallyLines`, t21), whose "rows with no date" line still counts only
  `not legible` and blank (77). t21 is next batch's and loses its `blockedBy` here.
