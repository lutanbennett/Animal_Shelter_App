# 2026-12-15: the splitter's mixed-totals rule, and why the line counts did not tie (#blimp t47, t48)

## t47: the counter was wrong, the data was right
The loader reported only the **split** lines (1,255). The table also holds one line for every unsplit bill and an Unallocated
remainder line wherever a bill's lines add up to less than the bill (`save_bill` makes it). Together that is the 1,438 rows.
`linesToWrite()` in `scripts/lib/bills-load.mjs` now counts every row, the dry run prints it as `linesToWriteInAll`, and an
`--apply` into an empty shelter stops if the rows read back differ. Bills and money already reconciled; nothing was rewritten.

## t48: mixed totals
Kept: split only when EVERY part has its own total or NONE does. Added: where SOME parts carry their own total (`= n` or `1 @ n`),
at least two do, the totalled parts are the items and the unpriced rest is left to the remainder line. Exception that keeps the
protection: when a totalled part's figure equals its own figure before the "=" plus the bare figures of the unpriced parts
("hospital 200, lab 1,900 = 2,100"), it is a receipt total and the text stays one line, so nothing counts twice.
Measured on the shelter's real file (counts only): 15 more bills now split, 6 already-split bills changed their line count,
and every bill whose lines exceed the total still loses all amounts. Most of the ~83 are not lists a rule can read (one
totalled part or none, free text); they keep one line and the note keeps the full text.
