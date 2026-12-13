# The importer and load scripts write one bill with one line (#bdsln step 8, #blimp t16)

2026-12-13. Counts only: the data is financial and the repository is public.

## What writes

Bills -> Import and `scripts/load-bills.mjs` build the same two arguments (`src/lib/bills/import-bill.ts`) and call
`save_bill()`; a row with a photo calls `finalise_bill_card()`, as the review screen does. The page opens on `bills.all`,
which `save_bill()` asks. The CSV template is unchanged.

The supplier is on the header. A line keeps an account only for a utility, or when the account names no supplier that is set
up. So the loader no longer makes an account for every shop.

VAT: a figure the receipt states is typed onto the line. Without one the kind's preset applies, as on the bill screen.

## Lines save_bill refuses

It refuses a vet treatment line with no animal and a utility line with no property. The file names no animal.

- **The loading script** saves such a row as the Unallocated remainder, which may name neither (layout question 5), and in the
  same transaction puts the row's own type back on that line, with its VAT preset. Nothing is rejected that was accepted before.
- **The Import screen** cannot do that under a person's session, so it refuses the row with the reason. The exception is a
  supplier whose one kind is the row's kind: `save_bill()` types the remainder itself.

## Meter readings

Parsed from the description (`src/lib/bills/meter-text.ts`): two faces, two dated reads, "unchanged", or a unit count.
Several unit counts in one description (several months in one bill) give none.

The file names no meter and no account, so the loader makes one account per property and utility, and a second where two
bills of one day show two meters, the larger reading taking the first. **This is provisional** until the invoices give meter
numbers (`#blimp`). A second reading for one account and day is skipped. The Import screen writes a reading only where the
row names an account, and says how many it did not.

## Measured on the real file, offline dry run

1,133 rows accepted, 0 rejected. 11 left unallocated keeping their kind (utility rows whose property cannot be told).
156 utility rows: 59 with both faces, 71 with units only, 26 with neither. `#blimp` t16 estimated 45, 89 and 22: an
"unchanged" meter and a bracketed "(N to N)" count as faces here, and four of the 26 are multi-month bills.

## UAT was not reloaded

UAT was on 0.56.0 with migrations 0523 onwards pending, so it had no `bills` table. Applying them ahead of the release would
have put unreleased schema under the deployed app and emptied the rehearsal data still awaiting review. It is a task on
`#blimp`, after the release.

## Proof

The loader's SQL was run on dev inside a transaction that rolled back: a vet remainder kept its type and VAT, a utility line
got its reading, and the total rule passed. The Import screen was driven on dev with a login holding only the Bills card.
`reset-uat-bills.mjs` now removes both new and old bills; its write has not been run.
