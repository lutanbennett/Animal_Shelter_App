# #blimp t68: apply the bill corrections Lutan approved from the receipt photos

`scripts/correct-bills-from-photos.mjs` (logic in `scripts/lib/bill-corrections.mjs`, tests in `scripts/bill-corrections.test.mjs`).

- **A sibling of `correct-bill-lines.mjs`, not an extension.** That script hard-codes two line splits found by supplier and total; this one is driven row by row by the approved corrections file. Sharing a file would have meant two unrelated jobs behind one set of flags.
- **Only rows whose decision starts `APPROVED`.** Bills 21, 106, 165, 228 and 886 are on a fixed leave list in the library and are printed as `SKIP … left as it is on purpose` whatever their row says.
- **Finding a bill.** Nothing on a bill records its sheet row, so (as `attach-bill-photos.mjs` does) the sheet row goes through `import.csv.rows.csv` to the import row's amount, and the bill is the one unvoided bill with that amount **and the value the file says is "on the bill" now**. That doubles as the refusal the brief asked for: a bill whose current value is not the file's "before" is not found, and is reported. A bill already holding the receipt's value is `ALREADY` and gets nothing, so a second run changes nothing (proven on UAT: 53 already applied, 0 to change). Where the new value is shared by two bills, a rerun cannot tell which, so it prints a `QUESTION` instead of guessing.
- **Dates** set `date_precision`, `bill_date` and `bill_period` together, as the table's check requires. A visit made from the bill (a bill line points at it) that sits on the bill's old day moves by the same number of days, with its lab tests, procedures, weights and prescriptions on that day. A stock delivery on the old day takes the new **bill date** only: its `received_at` and its receipt rows are fixed by the database on purpose (`stock_deliveries_stamp`, `stock_receipts_cost_only`), so when the stock arrived stays as recorded. A visit or delivery shared with another bill, or a day becoming a month, is a `QUESTION` and that bill is skipped.
- **Amounts.** One line takes the new total. Several lines: the whole difference goes on the largest line (on bill 945 that is the materials line, beside a discount line), never taking a line below zero; the database's `bills_total_in_step` then proves the lines add up, and the dry run prints each changed line.
- **The animal (bill 938).** The visit moves first, then the lines (`bill.visit_other_resident` refuses a line pointing at another animal's visit), with the visit's lab tests, medicines, procedures and weights. A visit shared with another bill would be a question.
- **The doubled bills.** The loaded copy is voided first, with `duplicate_of` the typed bill, then the typed bill gets the receipt number. `invoice_number` is not unique on this table, so voiding first is ordering for safety, not a constraint. Proven against UAT's real triggers in a rolled-back harness (UAT does not hold these bills), including that a second run does not void twice.
- **Each bill is its own transaction;** the dry run runs each one in a transaction that is rolled back on purpose, so a trigger that would refuse shows before `--apply`. `--confirm` must equal the dry run's count.

## The split, re-counted

On **UAT** (2026-12-26): 78 approved rows of 82. **54 changed** (49 dates, 4 amounts, 1 animal), read back with every total equal to its lines. **Not on UAT:** the three doubled bills (typed after UAT's copy was taken), 13 held-back rows and 5 electricity or water rows (UAT predates those loads), and 6 undated loaded bills where the amount alone finds none or several (1068, 1072, 1117, 1118, 1125, and 1124 on the rerun). Five more are the leave list.

**Production's split is the planner's dry run**, not this file: the held-back, electricity and water bills have been loaded there since 24 December, so some of those 18 rows may now resolve. A held or utility row whose bill is still not found stays where it was, for its own import file.

## Not fixed here (for the planner to file)

`load-bills.mjs` does not compare its rows with bills typed by hand on the app, which is how the three doubled bills happened.

## Follow-up the same day: a reserved-word alias, and a probe that reaches the follower queries

Production's first dry run stopped at the visit-follower query: `... ::date::text day` is a syntax error (`day` needs `as`). UAT never ran that query, because no date it corrected had a visit. Every alias in the script now has `as`, and `--probe-followers` (read only) runs both follower queries on ten real bills with visits and ten with deliveries, on any database. With the old line it fails with the production error; with the fix it reads 10 visits and 10 deliveries on UAT.
