# The line-items workbook becomes the loader's files (#blimp t54, t61)

2026-12-21. Step zero: `git grep` on `origin/main` found nothing reading the workbook's hand-entered columns, and no decision file or commit covered it. No migration.

## What was built
- `scripts/bills-sheet-to-loader.mjs` (+ pure `scripts/lib/bills-sheet-load.mjs`): the workbook plus the converter's ORIGINAL import file (and its three sidecars) in; a new import file and its `.no-name.csv`, `.vat.csv`, `.lines.csv` out, plus `.rows.csv` (new row to sheet bill) and `.to-fix.txt` (every sheet row that would not load, with the reason). Counts only on screen; the files are real data and stay in `.local/`.
- **t54.** `N.2` / `N.3` become their own import row, appended after the originals (so no original row number moves for them), copied from row N with: the sum of its own lines as the amount, the sheet's whole-bill description, no photo name and no invoice number (both belong to the first receipt). When a bill is split, N's amount is also the sum of ITS lines, so neither half shows the combined figure. VAT stated on a split bill is dropped (a figure stated for two receipts is neither's).
- **t61.** Line fields: `resident code` and `residet` (R0064 and R-0179 alike, written `R-0064`), `vet appointment` (the animal's name; `No resident` = none, also accepted in `residet`), `product`/`qty`/`weight`/`unit of measure` (a delivery), `lab work` / `blood test` (the lab mark). Prescription, notes, `not yet named`, `look at?` are ignored. `N/A` and a lone dash are blank in every hand-entered column. A float left over from a sum (99.99999999999999) is its figure.
- **Hold-back.** `--hold-back <file>`: a bill number at the start of a line (so the prose in the working file is skipped); that bill and its `.2`/`.3` parts are left out, every later row moves up, and it is counted.
- **Cost types.** `--kinds <cost-types.txt>`: a kind that differs only in capitals is written as the shelter spells it (production has `Lab work`, `Cleaning products`); one that is not a cost type (Discount and Deposit are accepted: the Desktop list predates 0543) is reported.
- **Loader.** The lines file gains optional columns `animal_name`, `product`, `qty`, `weight`, `unit` (named, optional, as t51 designed). `planVisits` settles a line's animal from `animal_name` without reading the description; `planDeliveries` reads a line with a product by `readSheetDelivery`, with or without `--ingredients`.

## Rules that are judgement
- **Code and name disagree: the code wins** (the visit goes to the code's animal) and the loader counts it as `codeAndNameDisagree`; nothing is refused, because a nickname is not a fault.
- **A name that fits nobody, or two residents, is refused** (`nameMatchesNoResident`, `nameFitsSeveralResidents`): the visit is not made and the description is NOT used as a fallback, which is the guessing this replaces. A visit on the wrong animal is a false medical record; a missing one is a gap.
- **`No resident`** gives no visit (`noResident`); mixed with an animal on one bill, `noResidentMixedWithAnAnimal`.
- **Delivery.** The product names an ingredient exactly (case aside), or through the ingredient map. Weight units convert to the ingredient's own; count units (can, ea, tablet) must be the same word; anything else is `unitMismatch`. qty x weight when both, else whichever is given.

## Found in the loader, fixed here
`--vet-lines` was documented and `planVisits`/`billEntries` handled it, but `load-bills.mjs` never declared `vetLines`, so any `--visits` run stopped on `ReferenceError`. The flag is declared, passed to `planVisits` as `splitLines`, and a settled vet bill is rebuilt with its per-line animals (the planners' `visit`, `moreVisits`, `vetSplit`, `restToAnimal`, `deliveries` carried across).

## Not done, and why
- **t53 (a visit for an animal that has since died, when the visit is on or before the death)** is a database rule: the deceased lock refuses any new visit, so loading it needs a migration. Out of this stream's boundary; the loader still refuses it (`residentDeceasedRecordLocked` / `afterDeath`).
- **Deposits**: left to `--fold-deposits` as already built.
- **The dev dry run of the whole copy** is not meaningful: dev holds 53 bills, none of the shelter's suppliers or clinics and 11 of its cost types are missing, so 940 of 1,154 rows are refused on dev for those reasons and no vet visit can be planned. Counts are in the PR. The full read waits on the UAT mirror (`uat-base-mirror`).
