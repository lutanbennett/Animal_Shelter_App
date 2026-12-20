# Slip review sheet: every slip sorted against the bills, and one spreadsheet for Lutan (#bphfl t6, #slgap t3 and t8)

Counts only. Names, payees, amounts and slip text live in the main checkout's `.local/slip-match-PERSONAL-DATA/` and on Lutan's Desktop; this repository is public.

## What was built
`scripts/match-slips.mjs` (pure logic in `scripts/lib/slip-review.mjs`, tested on invented rows) reads the 1,855 slips the reader produced and the bills file, calls `matchSlips` and `slipKind` (no second copy of either rule; no change to `src/lib/bills/`), and writes `slips-review-PERSONAL-DATA.xlsx` to the private folder and the Desktop. It reads nothing from production and writes to no database. `--dry` prints counts only.

## Which bills file
`no-date-run-FINANCIAL-DATA.csv` (newest, 2026-12-14). It has the same 1,133 bills and the same dates as `all-FINANCIAL-DATA.csv`, 1,016 with an exact day, 156 with a month only, 77 with neither; the two differ only in the supplier column on 159 rows, where the newer one carries the filled supplier names (748 bills with a supplier). Utilities (electricity 79, water 77) are in it. The bills are not loaded into production (`#blimp` t29), so this is the converter's output, and the sheet says so.

## Where the 1,855 end up (they add up, printed by every run)
- Matched 241 (rung 1, same day, amount and supplier: 1; rung 2, same day and amount: 240). Bangkok Bank 182, Kbank 59. 2025: 41, 2026: 200, 2024: 0.
- Possible 365: no exact day on the bill 259; paid 1, 2 or 3 days off 30, 20 and 7 (each extra day adds that many); several slips want one bill 22; two images with one transaction id 2; same day and amount but the slip and the bill do not look like the same business 25 (see the follow-up below). Shown together by group, never settled. Bangkok 204, Kbank 161.
- No bill 1,242 (Bangkok 737, Kbank 505; 2024: 24, 2025: 549, 2026: 669).
- Money coming in 5. Not a slip 2 (the QR images).
- Bills with no slip: 892 of 1,133 (775 dated). That is fine by Lutan's ruling; 54% of dated bills are inside the slips' date window anyway.

Rung 1 fired once because the payee map is only the supplier names already on the bills: a slip names the legal company and a bill the shop (`#slgap` t2). 29 suggested pairs (payee, supplier, times seen), proved by a same-day match on an amount no other slip or bill shares, are in a private file for a person; none is loaded anywhere.

## Rules applied
- Wages and lump repayments are set aside before matching (they would falsely claim a bill of the same amount) but still get a row. A memo of "me" is NOT treated as personal: those slips are matched like any other and the "looks like" column is a hint only (`#slgap` t3 correction).
- A near miss (paid days off, or a bill with no exact day) is a possible match a person decides, and is also on `To review`, because nothing about it has been vetted. So `To review` has 1,583 rows (1,242 with no bill plus 341 near or doubtful matches): about 473 distinct payees; 43 have no readable note and say so; every row has a Drive image link (same sharing as before). The sheet is sorted by payee so alike rows sit together.
- A second run reads `To review` back by transaction ID (the row key; two images sharing an id get their own key) and keeps every answer, even for a slip that has since found a bill. Proved on invented rows in the test, and on the real workbook: three answers filled in, run again, all three kept, nothing re-asked, then cleared.

## Checks
- **Follow-up check against the images (the planner asked, 2026-12-20).** 21 of 30 randomly chosen matched slips were fetched read-only from Drive and looked at, each compared with its bill row (payee, amount, day, what it was for): 21 right, 0 wrong. The other 9 of the 30 were compared by text only, not by image. Ten random `To review` slips were looked at the same way, description included: 10 of 10 right on amount, day and note; in 2 the payee has banner text from the slip running into it (already known, flagged long, cosmetic). The check also showed that 113 of the 266 first matches were round amounts and that 87 had a payee sharing no word with the bill, so same day and amount alone can be a coincidence. A match is now KEPT only when the slip's payee or note shares a word with the bill's supplier, place, kind or description, or points to the same kind of spending (fuel, medicine, food, electricity, materials). Otherwise it is held as possible and also put on `To review`: 25 slips (list in the private folder, `matched-payee-may-differ-PERSONAL-DATA.csv`). Some of the 25 are fine (a shop whose name is spelled differently in Latin letters) and one is plainly wrong (a "hair" slip against a water bill), which is why a person looks. Matched fell from 266 to 241; 102 of the 241 are round amounts, and all round ones in the image sample were right. The test is in `slip-review.test.mjs`.
- The finished workbook was read back cell by cell: five sheets, the drop-down (Shelter, Personal, Not sure) is on the answer column, 263 rows carry Thai payees, links present. Not opened in Excel itself; that, and the layout, are for Lutan's first look.

## Not done / for later
- Money coming in is read from the note only (words like sold, sale, income); it found 5 and will miss others. They stay visible in `To review` if they also match nothing.
- No bill is created or changed. `#slgap` t8's remainder is Lutan reading the sheet; his answers then feed t4's create path one press at a time.
