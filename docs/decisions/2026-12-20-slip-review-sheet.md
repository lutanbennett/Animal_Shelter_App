# Slip review sheet: every slip sorted against the bills, and one spreadsheet for Lutan (#bphfl t6, #slgap t3 and t8)

Counts only. Names, payees, amounts and slip text live in the main checkout's `.local/slip-match-PERSONAL-DATA/` and on Lutan's Desktop; this repository is public.

## What was built
`scripts/match-slips.mjs` (pure logic in `scripts/lib/slip-review.mjs`, tested on invented rows) reads the 1,855 slips the reader produced and the bills file, calls `matchSlips` and `slipKind` (no second copy of either rule; no change to `src/lib/bills/`), and writes `slips-review-PERSONAL-DATA.xlsx` to the private folder and the Desktop. It reads nothing from production and writes to no database. `--dry` prints counts only.

## Which bills file
`no-date-run-FINANCIAL-DATA.csv` (newest, 2026-12-14). It has the same 1,133 bills and the same dates as `all-FINANCIAL-DATA.csv`, 1,016 with an exact day, 156 with a month only, 77 with neither; the two differ only in the supplier column on 159 rows, where the newer one carries the filled supplier names (748 bills with a supplier). Utilities (electricity 79, water 77) are in it. The bills are not loaded into production (`#blimp` t29), so this is the converter's output, and the sheet says so.

## Where the 1,855 end up (they add up, printed by every run)
- Matched 266 (rung 1, same day, amount and supplier: 1; rung 2, same day and amount: 265). Bangkok Bank 196, Kbank 70. 2025: 46, 2026: 220, 2024: 0.
- Possible 340: no exact day on the bill 259; paid 1, 2 or 3 days off 30, 20 and 7 (each extra day adds that many); several slips want one bill 22; two images with one transaction id 2. Shown together by group, never settled. Bangkok 190, Kbank 150.
- No bill 1,242 (Bangkok 737, Kbank 505; 2024: 24, 2025: 549, 2026: 669).
- Money coming in 5. Not a slip 2 (the QR images).
- Bills with no slip: 867 of 1,133 (750 dated). That is fine by Lutan's ruling; 54% of dated bills are inside the slips' date window anyway.

Rung 1 fired once because the payee map is only the supplier names already on the bills: a slip names the legal company and a bill the shop (`#slgap` t2). 29 suggested pairs (payee, supplier, times seen), proved by a same-day match on an amount no other slip or bill shares, are in a private file for a person; none is loaded anywhere.

## Rules applied
- Wages and lump repayments are set aside before matching (they would falsely claim a bill of the same amount) but still get a row. A memo of "me" is NOT treated as personal: those slips are matched like any other and the "looks like" column is a hint only (`#slgap` t3 correction).
- A near miss (paid days off, or a bill with no exact day) is a possible match a person decides, and is also on `To review`, because nothing about it has been vetted. So `To review` has 1,558 rows (1,242 with no bill plus 316 near misses): about 465 distinct payees; 42 have no readable note and say so; every row has a Drive image link (same sharing as before). The sheet is sorted by payee so alike rows sit together.
- A second run reads `To review` back by transaction ID (the row key; two images sharing an id get their own key) and keeps every answer, even for a slip that has since found a bill. Proved on invented rows in the test, and on the real workbook: three answers filled in, run again, all three kept, nothing re-asked, then cleared.

## Checks
- 30 matched pairs chosen at random: the bills file carries no photograph (`photo_filename` empty), so there was no bill image to put beside the slip. Compared by text instead: 23 share a distinctive word between slip and bill row, and the other 7 were read by eye and are plainly right (a pharmacy payee against a medicine bill, a gateway meat order against a food bill). No wrong pair seen; this does not prove the other 236 right.
- The finished workbook was read back cell by cell: five sheets, the drop-down (Shelter, Personal, Not sure) is on the answer column, 263 rows carry Thai payees, links present. Not opened in Excel itself and ten rows were not checked against their images: that is for Lutan's first look.

## Not done / for later
- Money coming in is read from the note only (words like sold, sale, income); it found 5 and will miss others. They stay visible in `To review` if they also match nothing.
- No bill is created or changed. `#slgap` t8's remainder is Lutan reading the sheet; his answers then feed t4's create path one press at a time.
