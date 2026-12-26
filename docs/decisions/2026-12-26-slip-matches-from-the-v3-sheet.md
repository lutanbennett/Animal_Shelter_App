# Slip matches are loaded from the v3 sheet by a sibling script (#slgap t11)

`scripts/load-slip-matches.mjs --sheet <xlsx>` files payment slips on the bills Lutan typed in the MATCH column. It is a sibling of `load-slips.mjs`, not a mode of it:
that loader's whole plan is "one slip, one bill, and a slip on any bill is done", and bending it would have risked the 0.4 bulk load's already-proven rules. The upload code is the same.

- **Source of truth is the MATCH column only.** Shapes: `N`, `N & N`, `N (Part)`, blank; anything else is listed as cannot-read, never guessed. The suggested column is never read.
- **Bills and slips are found by the hidden ids** (bill id column, slip md5 column). A bill number is only a pointer to the id on the row that carries that number.
- **One attachments row per bill**, same `slip_ref`, `slip_ref_both_reason` set when a slip sits on several bills (0590). No migration.
- **Left as they are:** a slip already filed on a bill the sheet does not name; a slip whose reference the app filed itself. A half-finished slip resumes (only the missing bills are written). Skipped: the sheet's salary ("Pay") group, voided bills, bills not in the database.
- **Dry run by default**; prints counts only. Groups are checked against the database's bill amounts, both directions; a `(Part)` group is listed apart (slips are meant to fall short). The list is written to `.local/` of the main checkout with FINANCIAL-DATA in its name.
- Not built: moves (#slgap t12 is a one-off production step).
