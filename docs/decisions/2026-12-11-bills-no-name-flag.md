# A "no name on the receipt" flag on general bills (schema half, 0517)

**Date:** 2026-12-11 · **Backlog:** `#bbase` task 2 · **Migration:** `0517_general_bills_no_name_flag.sql` · **Status:** schema only; `src/` and the converter are the next stream's.

## The column

`general_bills.no_name_on_receipt boolean not null default false`.

**Why this name:** it says what was observed (the receipt has no name), not what the system does with it, and it is not
`supplier_unknown` (which would read as "we have not found out", the opposite of what `true` means). Existing rows all read `false`.

## What the values mean

"Supplier" here is `general_bills.account_id` (the bill account, which carries the supplier name). Empty = `account_id is null`.

| `account_id` | `no_name_on_receipt` | Meaning |
| --- | --- | --- |
| set | `false` | Named. The normal case (804 of 977 on 2026-12-11). |
| null | `false` | **Nobody has looked yet.** Belongs in the queue. (The 173 untagged today.) |
| null | `true` | **Someone looked; the receipt carries no name.** Settled, stays out of the queue. |
| set | `true` | Contradiction. The app must not write it, and setting an account must clear the flag. |

No database check enforces the last row on purpose (additive, harmless to code that does not know the column); the app half owns it.

## What the app half must do

- **Converter (`scripts/bills-import-convert.mjs`):** write `no_name_on_receipt = true` only for a row the source marks as
  having no name on the receipt; never infer it from a blank supplier cell (a blank is "not looked at yet" = `false`).
  Never emit `true` together with a supplier.
- **Queue:** the list Lutan works through is `account_id is null and no_name_on_receipt = false`. Marking a row "no name on
  the receipt" sets the flag `true` (account stays null); naming it sets `account_id` and resets the flag to `false`.
- **Screens/totals:** a row with `true` is not "missing a supplier" in any warning or count; show it as "No name on receipt".
- **Gating:** use the activity the general-bills write already asks (`bills.general`); the flag adds no new permission.
