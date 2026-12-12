# Resetting UAT to rehearse the bills load again (#blimp)

Counts only: the data is financial and this repository is public.

## What was done, with Lutan's approval

`scripts/reset-uat-bills.mjs` removed the one loader run's 977 bills and 70 accounts, then (`--replace`) removed all 62 UAT suppliers and 11 branches and
created production's afresh. Dry run by default, writes only to UAT, refuses if anything points at a supplier it would remove.

Read back: every copied field identical to production (62 suppliers, 11 branches), the same 21 kinds. Reload: 977 of 977, 0 rejected, 62 accounts, 2,178,428.24 THB.
2026: Vet appointment 152 / 409,478.80, Medicine 92 / 93,482.75.

## What the rehearsal found

- **A spelling difference stops the whole load.** Against production's list 166 bills were unmatched (three shops spelled differently, one missing), and the loader
  writes nothing while any is. Lutan fixed all four on production; the second copy matched 977 of 977.
- **The guard earned its place.** The first attempt refused because three published Shelter Friends still pointed at UAT suppliers, which would have cascaded.

## What production needs, in order

1. A fresh export of its suppliers and a `load-bills.mjs` dry run against the real database: 0 rejected before `--apply`.
2. Re-run the converter with the supplier map's `kind` column; check the report counts 182 supplier-decided rows.
3. `Vehicle Fees` and the other kinds present (they are).
4. `load-bills.mjs <file> --suppliers <map> --added-by <user id> --env production`, then `--apply` by a person at the keyboard. **Do not run `load-suppliers.mjs`**
   first: it would create suppliers production does not have.

## What only worked because this was UAT

Deleting bills, accounts and suppliers and reloading could be repeated freely. Production has no such reset: the loader only adds, and a wrong load is corrected bill by bill.
