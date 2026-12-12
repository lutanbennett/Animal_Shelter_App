# The loaders accept UAT, and batch one is loaded there (#blimp)

Counts and shapes only: the spreadsheet is financial data about real people and this repository is public.

## The guard

`load-suppliers.mjs` and `load-bills.mjs` refused `--env uat` ("there is no UAT database yet"), untrue since UAT got its own project. Both now ask
`scripts/lib/target-db.mjs`, which accepts a URL only when it is the project `--env` names (production also pinned to its ref).

Run them from the main checkout (that is where `.env.deploy.uat` is), with `SHELTER_ID` set in the shell: UAT's file holds none.

## A branch written with and without its code

Four branches appear in the supplier map on some rows with a branch code and on others without. The loader created one branch or two depending on row
order, and a second `--apply` would have tried to write a code another row already held. A codeless row is now the same branch as a coded one of the same
name, in either order, and a re-run plans nothing (tested). The two duplicates the old behaviour made on UAT were deleted before any bill referred to them.

## What is on UAT (2026-12-12)

- 55 suppliers created, 5 matched ones already there; 15 branches (19 label pairs in the map, four being the coded/codeless twins).
- 70 bill accounts and 977 general bills, 0 rejected: 748 with an account, 9 with a stated VAT; dates 864 day, 29 month, 6 year, 78 none. The total equals the file's.
- The kind tree was already there. 20 bills are on "Vehicle costs", which is a parent; the converter still types them that way.
- Not loaded: batch two (156 utility bills, needs the properties), and photographs (the file names none).
- Production: dry run first and read the branch counts; twins are no longer planned twice.

## Vehicle bills (Lutan, 2026-12-12: sort them by description)

`Vehicle costs` is a heading that holds no bills. The converter now types a licence, registration, road tax or insurance charge as `Vehicle Fees` and every other vehicle bill as
`Vehicle Repairs`. The 20 on UAT were moved the same way: 19 repairs, 1 fee. **Re-run the converter before the production load**; a file written earlier still says `Vehicle costs`,
and `Vehicle Fees` must exist there first.
