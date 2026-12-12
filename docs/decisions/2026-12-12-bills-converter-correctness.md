# The converter, the supplier loader and a new bills loader, so batch one can go (#blimp, #bedit)

Counts and shapes only: the spreadsheet is financial data about real people and this repository is public.

## Step zero (is it already built?)

- **Kind labels (`#blimp`): already landed.** `c7f767299` amended `KIND_FOR_CATEGORY` the day the task was written. Every label the map writes
  (`Food`, `Medicine`, `Materials and equipment`, `Fuel`, `Vehicle costs`, `Police Protection`, `Other`) is spelt as the list Lutan read off his own
  screen on 2026-12-11. **No mismatch remains, so the "three that do not match" cannot be named.** That list is his word, not a live read (no check
  reports kind names); `bills-import-convert.test.mjs` now pins the map to it. All 977 general rows dry-run clean.
- VAT, branch keying, the no-name sidecar and the load were all still open.

## Decision 1: VAT is read from the receipt's own words, and 7/107 only checks it

`statedVat()` takes the figure after the word VAT, skipping a rate, and requires two decimals (so `+ VAT 7 = 1000.00` and `VAT; paid by QR` state none).
`amount` stays the gross. It is written beside the file as `<out>.vat.csv` (row, vat_amount) because the importer's template is closed to new columns.

Measured on the real file: **80 rows state a VAT that fits (72 agree with gross x 7/107 to the satang, 8 differ and are written as stated), and 1 states
more VAT than the whole bill, which is left out.** The task said 86; this is 81 stated with the impossible one counted, and the difference is not
explained (the 86 was another session's count). Of the 80, 9 are shop and vet bills (batch one) and 71 are utility bills (batch two).

## Decision 2: a branch is its code

`supplier_locations.branch_code` is unique per supplier (0510), so the loader keys a branch by its code when it has one, and by its name when it has not.
The supplier map takes two optional columns, `branch code` and `suburb`; a map without them reads exactly as before. The composed account label is
`branchLabel(name, location, code, suburb)`, the same function the importer's catalogue uses. A branch that already exists without its code or suburb is
**filled, never overwritten** (`load-suppliers.mjs` now prints `locationsToFill`).

The four suppliers that would have merged two shops, and the two that look like merges and are not, are all handled by giving each real branch its own
code: 12 branch keys across 7 suppliers. One thing from the brief was not true: the map row for the 00048 receipt still said Mae Hia although Lutan answered
Hang Dong on 2026-12-11; the derived map applies his answer.

**Where the codes live.** The map is private and gitignored, so the branch columns are added by a scratch script in the main checkout's `.local/` and not committed.
The committed code is the mechanism and its tests, with invented names.

**A wart worth knowing:** production's 11 branches were loaded named by suburb, so the Ratchaphruek branch of one shop keeps the name "Hang Dong" and gains its code,
and its sister branch is created as "San Phak Wan". Renaming a branch is a screen action, not a loader one.

## Decision 3: the loader, not the importer, reads the sidecars

Bills -> Import takes a closed nine-column template, and a column it does not know is `badHeader`. Adding `vat_amount` and `no_name_on_receipt` to it would
change what a person's own hand-made file may contain. So `scripts/load-bills.mjs` runs the importer's own checker (`parseBillImport`) over the file and then
writes each good row with the two extra values from `<out>.vat.csv` and `<out>.no-name.csv`, keyed by the import file's line. It **refuses** to run without
both, or when their row counts differ from the file (files from two converter runs cannot be mixed), and never writes the flag beside an account.

The import had never been able to create a bill account, and production has none. The loader creates, from the filled map, exactly the accounts the file names,
each linked to its branch, and refuses (writes nothing) if one has no pair in the map or its supplier or branch is not loaded. It refuses a shelter that already holds bills
unless `--allow-existing`. `bills.added_by` has no default outside a login, so `--added-by <user id>` is required.

## What was run (dev only; a worktree has no production credentials)

On a disposable dev shelter, then removed again: 60 suppliers, 19 branches, 70 accounts and **977 general bills landed, 0 rejected**: 748 named, 229 not yet named,
9 with a stated VAT, dates 864 day / 29 month / 6 year / 78 none, and the amounts summed to the same figure as the file. **Batch two (156 utility bills): 11 pass and
145 are rejected `placeUnknown`**, as designed: the properties do not exist until the Director names them (`#bbase`, person).
No row was rejected for an unknown or ambiguous account in either batch. No bill in the file is marked no-name on receipt (the map holds no marker rows yet), so that path is proved by tests, not by the real file.

## For whoever runs production

Batch one: `load-suppliers.mjs <map> --env production` first (it will fill codes and suburbs on the 11 existing branches and create the rest), then
`load-bills.mjs <batch1> --suppliers <map> --added-by <id> --env production`, dry first. Expect 977 rows, 70 accounts to create, 0 rejected.
