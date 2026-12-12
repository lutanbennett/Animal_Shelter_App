# A supplier can decide a bill's kind (#blimp)

Counts and shapes only: the spreadsheet is financial data and this repository is public.

## The fault

The spreadsheet has one medical category, so the converter typed every clinic and hospital bill as `Medicine` and wrote no `Vet appointment` rows at all.

## What was done

The supplier map gained an optional `kind` column. A filled cell decides the kind for that supplier whatever the row's category. Every spelling of one supplier must
carry the same value or the converter stops. The report counts the rows it decided.

**In the map, not a list in the converter.** It is a judgement about a named business, so it sits beside the names a person curated; a list in code would put the shelter's
suppliers in a public repository, and tests use invented names. It is never a match on the name: the animal pharmacy has a vet-like name and stays on `Medicine`.
The cost: the map is a local file, so a copy without the column silently types them as `Medicine`. Check the report's count after converting.

**This is a stopgap.** `supplier_kinds` (0523) is the permanent home for "this supplier issues vet bills". When its app half ships, remove the column; do not grow it.

## Correcting what was already loaded

`load-bills.mjs` only adds, so reloading would have held every bill twice. `scripts/bills-rekind-by-supplier.mjs` changes the kind in place: dry run by default,
only `Medicine` bills that are not voided, one transaction, audited, with a correction reason. Nothing is deleted or created.

On UAT, 2026-12-12: 182 bills moved, a second run planned 0, 977 general bills before and after. For 2026: Vet appointment 152 bills / 409,478.80 THB;
Medicine 92 / 93,482.75 (one more than the regenerated file's 91, so one Medicine bill on UAT did not come from it).

## Before the production load

Re-run the converter with the map that has the `kind` column; the earlier import file still says `Medicine`. One supplier was renamed in the map; the supplier row on
UAT and production has to be renamed to match before the loader can create its accounts.
