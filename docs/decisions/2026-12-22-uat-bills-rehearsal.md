# The full bills rehearsal on UAT (#blimp t40; folds in t28, t35)

2026-12-22. Counts only: the data is financial and the repo public. Per-row reports are in the main checkout's `.local/uat-rehearsal-FINANCIAL-DATA/`. No code changed.

## Step zero
Nothing in `origin/main` had run this: UAT was 6 migrations behind, `load-bills.mjs` had never been run against UAT's real catalogue with the converter's output.

## What was done
1. **0593-0598 applied to UAT** (Lutan 2026-12-22: apply them first, rehearse after; UAT's deployed code stays on 0.59.1). Dry run ok on all six, apply ok, `--status`: 599 applied, 0 pending.
2. **UAT refresh: not run by this stream.** Lutan had refreshed UAT himself; his refresh stopped partway on the memes table (a finding, below). The final dry run showed every table the load reads equal to production: suppliers 62, supplier_locations 11, bill_kinds 46, residents 312, clinic_visits 102, bills 8, bill_lines 17.
3. **Convert.** `bills-import-convert.mjs` over the receipts file (1,133 bills; 1,154 rows after the workbook's splits), then `bills-sheet-to-loader.mjs` over a COPY of the workbook (22 split bills made, bill 468 held back, 2,566 lines from the sheet, 539 with an animal code, 620 with a vet name, 142 `No resident`, 129 with a product). Sheet rows that would not load: 10 lab marks that are not one of UAT's 10 blood test types, 2 bad quantities, 3 products with no quantity, 1 quantity with no product, 1 bad resident code.
4. **Load** with `--fold-deposits --visits --vet-lines --blood-tests --allow-existing` (UAT already held 8 production bills), as a UAT admin login.

## Read back from UAT (database, after the load)
| | |
|---|---|
| bills now / live | 1,014 / 1,011 (1,008 written + 6 already there; 3 voided) |
| bills with at least one line | 1,014 (all) |
| lines | 2,121; with an amount 2,119 |
| bills with one line / with more | 606 / 408 (most lines on one bill: 13) |
| split lines written | 1,736 (1,734 with an amount) on 794 bills |
| utility bills loaded | 11, one line each (the 145 others refused: no premises on UAT, known, t46) |
| visits created | 56 (16 bills attached to an existing visit); UAT visits now 154 |
| stock deliveries | 25 bills, 58 receipts written |
| blood tests created | 0 (UAT keeps 61) |
| deposits | 2 folded, 8 left as their own row, 1 row split into two payments |
| refused | 145 `placeUnknown` (utility, no premises) |
| vet rows with no visit | deceased lock 70, name fits nobody 25, no resident 22, supplier is not a clinic 7, no resident mixed with an animal 3, more than one animal 3 (201 vet rows considered; 71 got per-animal lines, 130 kept one line) |

The loader's own `readBack` (bills, lines, receipts, total) equals what the database says; the Expenses screen was NOT opened (no UAT login was available to this stream and #expac.t7, a timeout on this dataset, is open), so the Expenses total is judged from the database sum, not the screen. The load total read back equal to the loader's own.

## Judgements, none silent
- **A private rule named a supplier that production does not have** ("Wualai Agricultural"; production has "Wualai pet shop"). With the rules file the loader refused to apply (15 rows, one account with no pair). Not guessed to be the pet shop: the converter was re-run without `--rules`, so those 15 bills are quarantined for a person to tag in the queue (quarantine 197 bills instead of 182).
- **11 lines on general (shop) bills are kinded Electricity/Water in the workbook**, and a utility line needs a premises (`bill.utility_needs_property`). The kind was blanked on those 11 lines in the private copy, so each takes its bill's kind. **13 lines kinded Vet appointment sit on Medicine bills**, with no vet visit to name an animal (`bill.treatment_needs_animal`); blanked the same way. The sheet itself is untouched. Neither is caught by the converter's to-fix list today.
- Both refusals rolled back the whole load (one transaction), so nothing partial was ever on UAT.
- Known and not worked around: visits for animals that have since died (t53, a database change); the 153-odd clinic receipts that cannot make a visit; utility bills with no premises (t46).
- This is a rehearsal of the machinery: Lutan's final pass on 'look at?' and 'not yet named' is not done.
