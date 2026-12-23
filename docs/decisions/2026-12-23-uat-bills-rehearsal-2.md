# 2026-12-23: the bills rehearsal, run again on the refreshed UAT

**Context.** The first rehearsal (`2026-12-22-uat-bills-rehearsal.md`) ran before UAT was refreshed. Lutan then refreshed UAT and asked for another full import to find blockers, ingredients above all. This records that run. Counts only: the repo is public and the sheet is real data. The per-row files stay in the main checkout's `.local/uat-rehearsal-FINANCIAL-DATA/run4/`.

**What ran.** The latest line-items workbook was converted (`bills-sheet-to-loader.mjs`, with the blood test type names) and loaded to UAT with `--allow-existing --fold-deposits --visits --vet-lines --blood-tests --apply`. The loader had to be the one on `origin/main`: UAT no longer has `suppliers.is_clinic` since the vet-flag merge, and the older loader asked for it and died. No ingredient map was given (that is `#blimp t52`).

**Read back from the UAT database after the load.** 1,017 bills (1,014 live, 3 voided): 1,009 written plus the 8 UAT already held, 6 of which the load recognised. 2,467 lines. 232 clinic visits in all, 130 of them made by this load; 62 blood tests in all, 1 made by this load; 60 stock receipts, on 27 bills. Deposits: 2 folded, 8 left as their own row, 1 split into two payments. Total on the bills 2,199,263.36 THB, matching the loader's own read-back.

**Blockers found.**
1. **Ingredients.** UAT holds six ingredients (Carrots, Chicken, Dry Kibble, Egg, Kidney Support, Rice). The sheet names 21 products across 293 rows; 60 became deliveries. "Kibble" (about 120 rows, typos included), "Eggs", "Dog food", "Canned food" and "Vegetables" match no ingredient by exact name. Rice and Dry Kibble are held in cups while the sheet gives kilos, so 39 Food rows are skipped as a unit mismatch. Five products are medicines, not ingredients. This is the real ingredient map, `#blimp t52`.
2. **Utility rows.** 145 refused, no premises on UAT (`#blimp t46`). 11 loaded.
3. **Line kinds the database refuses.** 77 lines kinded Electricity, Water or Gas sit on bills that are not utility bills (rule `bill.utility_needs_property`), and a Vet appointment line with no animal is refused (`bill.treatment_needs_animal`). The load only went through after those kinds were blanked in a private working copy of the lines file: 77 utility lines, 81 vet lines on bills of another kind, and 10 more with no animal. The converter does not catch either shape; the sheet or the converter needs a fix.
4. **Bill 710.** Its Discount line was +30 where the rest are negative, so the lines added up to more than the bill and the loader stopped the whole run. Corrected in the private copy only; the sheet is Lutan's to fix.
5. **Blood tests.** 1 made. 5 of the 6 bills with lab work have no visit to attach to; the sixth is the one sheet row that would not load (a lab mark that is not a blood test type).
6. **Vet bills with no visit.** 44, because no resident (22), a pet name that matches no resident (13), mixed or several animals (6), and three single cases.
7. **UAT is 7 migrations behind `main`** (0604 to 0610). None was applied by this run.

**What changed from the first rehearsal.** The deceased lock no longer refuses visits (0603 shipped), which is why 130 visits are made against 56 before.

**Not done.** The Bills screen was not read as a person would: there is no UAT login for a driven browser (`#expac.t7`). The figures above are database reads.
