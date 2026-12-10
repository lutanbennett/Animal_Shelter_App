# Bills are filed by the bill's own date (`#bldat`, tasks 1 and 2)

- **No migration.** `attachments.date_taken` has existed since 0014 and `record_attachment()` already takes `p_date_taken`
  (default null). It is now the bill's day, or null.
- **Folder:** day or month -> `Bills/<yyyy>/<yyyy-mm>`; year only -> `Bills/<yyyy>`; unreadable -> `Bills/Undated`.
  Pure rule: `billFolderPath()` in `src/lib/bills/date-precision.ts`, reusing `#bdate`'s precision shape (no second way of saying "month only").
- **`date_taken` for imprecise bills is null**, never a made-up first of the month.
- **Where the date comes from:** the upload POST (and the upload-centre attach call) take optional `billDate` (YYYY-MM-DD, YYYY-MM or YYYY)
  and `datePrecision`. Neither sent = today, so the hand-photographed-today path behaves as before. An unusable value is a 400.
- **"The bill's own date" for the 1,133 incoming bills = the spreadsheet's date column**, because it is the only one readable
  mechanically; the importer (`#blimp`) passes it through these same fields. A reader of the photo can correct it later.
- **Not done here:** moving the seven bills already filed by upload month (task 3) needs a production Drive move, and the live
  count was not established from this stream. Left open on `#bldat`.
- New month folders are `yyyy-mm` (`2026-11`); existing upload-month folders are `11`. The two coexist until task 3.
