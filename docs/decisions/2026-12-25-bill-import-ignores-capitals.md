# Bill import matches kinds and places ignoring capitals (#imcap)

- `byName` in `src/lib/bills/import.ts` now compares trimmed, lower-cased names. An exact spelling still wins outright, so a shelter that really holds `Food` and `food` can still write either one.
- When no exact spelling exists and two stored names differ only by capitals, the row is put to the person, never guessed: places use the existing `placeMany` reject, and kinds get a new `kindMany` reject (en and th strings; Lao has no bills area and falls back to English).
- Accounts are NOT changed: the item named categories and place names only. Accounts still match exactly.
- Loader scripts (`scripts/lib/bills-*.mjs`) already lower-case and trim on cost types, procedures, blood tests and locations; `bills-dupes` owns `scripts/load-bills.mjs`, so nothing there was changed.
