# Re-filing bills already filed under their upload month (`#bldat` task 3)

Tasks 1 and 2 (file by the bill's own date; the partial-date rules) shipped in #2269 and are written up in `2026-12-10-bills-filed-by-bill-date.md`, which already settles the 117 partial or missing dates: month to `<yyyy>/<yyyy-mm>`, year only to `<yyyy>`, unreadable to `Undated`, nothing given an invented day.

- **`scripts/bills-refile-by-bill-date.mjs`** moves a bill photo whose Drive parent is `Bills/<yyyy>/<mm>` (two digits, the old upload-month shape) to the folder `billFolderPath()` gives for that bill, and sets `attachments.date_taken` to the bill's day (null unless the day is known). Dry run by default; `--apply` writes. Re-runnable: a file already in a new-shape folder is "in place".
- **Inbox bills with no date yet are skipped**, not sent to `Undated`: an inbox bill is pending, not unreadable. Only utility and general bills carry a precision, so only they can be `Undated`.
- **The two path functions are copied into the script** because `date-precision.ts` imports through the `@` alias, which plain node cannot load. Keep them in step.
- **Proved on dev:** dry run listed 3 real moves, `--apply` moved them and set `date_taken`, a second dry run said "would move 0; already in place 3". 17 attachments are fixture rows with no real Drive file and are reported and skipped.
- **Not proved:** production (this folder has no production Drive credentials). The production run is the planner's: dry run first, then `--apply` at a keyboard. Its count of "seven" is not established; the dry run states it.
