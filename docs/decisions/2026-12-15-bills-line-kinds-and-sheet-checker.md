# A split line carries its own cost type; one sidecar shape for everything the sheet will carry

2026-12-15, `#blimp` t51. Branch `claude/bill-line-kinds`.

## The fault

`readLinesSidecar` accepted exactly four columns, and `billArgs` stamped the bill's single kind on every split line. A hospital fee,
a procedure, medicine and lab work on one vet invoice all counted as *Vet appointment*, so the Medical Expenses tree could not open
the money up. The database already took a kind per line (`bill_lines.kind_id`, `save_bill`).

## The shape (three more tasks build on this)

`<out>.lines.csv` is **four fixed columns** (`row, position, description, amount`) followed by **any of the named optional columns**
listed in `LINE_OPTIONAL_COLUMNS` (`scripts/lib/bills-load.mjs`). Optional columns are found **by heading, in any order**; a blank
cell means "not given" and the field is left off the line; an unlisted or repeated heading is **refused by name**, so a typo cannot
be silently dropped. Files from earlier runs (four columns) read exactly as before.

Today the list holds one entry, `kind`. **To add the next column** (blood test types and a date for t50, delivery facts for t49, a
resident code on vet lines): add one entry to that map, read the field off the line where it is used. The reader's checks do not change.

## What `kind` does

- A line's kind is the cost type's **exact label** (the importer's own match). It is resolved against the shelter's live cost types
  in `billEntries` (`resolveLineKinds`), and `billArgs` uses it as `kind_id`; blank falls back to the bill's kind.
- **An unknown, archived or ambiguous name stops the load and names the row.** It never creates a type. A kind named with no cost
  types supplied also stops (an empty catalogue matches nothing).
- Exact match, case included, on purpose: it is the importer's rule, and a looser one here would let the sheet say what the Import
  screen would refuse.
- A split's remainder is unchanged: save_bill's Unallocated line, typed back to the bill's kind (`restKind`).

## The checker (`scripts/check-bills-sheet.mjs`)

Read-only, database-free, prints counts, column names and sheet row numbers only. Reads the "Line items" tab and reports what would
not survive a load: a bill id matching no bill (needs `--import`), lines over their bill's total, a bill total that changes between
rows or differs from the import file, a kind matching no cost type (`--kinds`), a resident code of the wrong shape or matching no
resident (`--residents`), amounts stored as text or formulas with no stored value, dates stored as serials, stray spaces, positions
out of order. Its summary (bills, lines, total baht, baht left Unallocated) is the sheet's own tally.

Run on a **copy** of Lutan's 2026-12-15 workbook (2,435 lines, 1,133 bills): 950 bills account for their total exactly, 180 are
partly split, **3 exceed their total**, 18 lines name a kind that does not match (case such as *Lab Work* against *Lab work*,
a misspelling, and the group *Medical Expenses*, which a line cannot use), and 6 resident entries are not in the shape R-0000.
The sheet's `resident code` column is empty; the resident entries sit in a column headed `Residet`, so the checker takes
`--resident-col`. Which column the loader will read is a decision for the stage that builds the resident code (t48's neighbours),
not made here.

## Not done, on purpose

No loading, no UAT, no change to his spreadsheet. The converter does not yet write a `kind` column and the loader has no reader for
the other workbook tabs: turning his edited sheet into a `.lines.csv` is the next step and belongs to whoever builds t50/t49 alongside it.
