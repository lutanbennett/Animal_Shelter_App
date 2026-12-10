# Meter readings: schema half (#mtred tasks 1 and 2)

Lutan, 2026-12-10: *"I think meter readings are super useful and we should be capturing them as we can build reporting off that"*; on the cost, *"that would be a schema change but is worth it going forward."*

## Decision 1: its own table, `meter_readings` (migration 0516)

Considered: columns on `utility_bills`. Rejected because (a) a property can be read between bills, which has no bill to hang columns on; (b) one bill can cover two meters, which columns cannot hold; (c) `utility_bills` is read by the expense report (0317, 0321, 0514), so widening it risks those functions for no gain.

## Decision 2: a reading belongs to the ACCOUNT, optionally to the bill

An account is the meter over time (`bill_accounts.account_ref` is the meter number, already present, no second field). A bill is one month. So `meter_readings.account_id` is required and `utility_bill_id` is nullable (`on delete set null`: deleting a bill must not erase consumption history). A consumption series is then a plain read of one account ordered by `period_end`, with no join; a bill with no reading just has no row. A trigger refuses a reading whose bill belongs to a different account.

## Columns (the specification for the app half)

| column | type | meaning |
| --- | --- | --- |
| `account_id` | uuid, required | the meter (`bill_accounts`) |
| `utility_bill_id` | uuid, null | the bill that carried it; null for a read between bills |
| `period_start` | date, null | date of the opening reading |
| `period_end` | date, required | date of the closing reading; unique per account |
| `opening_reading`, `closing_reading` | numeric(14,3), null | the meter faces |
| `units_used` | numeric(14,3), null | units as BILLED; stored, not derived (rollover, multipliers, history with units only) |
| `unit_label` | text, null | kWh, m3; null = take from the bill kind |
| `unit_rate` | numeric(12,4), null | price per unit when the bill states one |

A row must hold a closing reading or a unit count. Unique `(account_id, period_end)` makes a re-import idempotent (use upsert on it).

## What the app half should do

- **Bill form (utility only):** optional opening, closing and units fields. Fill units = closing - opening as a suggestion, editable; never block a save on a mismatch (rollover). Save the reading with the bill, `period_end` defaulting to the bill's date.
- **Report:** per account, units per period and cost per unit (bill amount / units), month by month, so a sudden rise shows. Months with no reading show a gap, not a zero. The expense functions are untouched; a reading report must be its own function asking `reports.expenses` (or `bills.utilities`).
- **Import (#mtred task 4+):** parse "meter 1,954 to 2,036 = 82 units" into opening/closing/units; "meter 3858 read 31/08/67, 3850 read 30/07/67" gives closing 3858 at 2024-08-31 and opening 3850 at 2024-07-30 (Buddhist-era year minus 543). Meter NUMBERS are not in the history; they come from the shelter into `account_ref`.
- **Controls:** draw edit/delete only when `can(perms, 'bills.utilities', ...)` is true; read needs `bills.utilities` or `bills.sites`.

## Access

Read: `bills.utilities` or `bills.sites` (read). Write: `bills.utilities`, the activity `utility_bills` already asks. No new card or activity, no security definer function, per-shelter policies as 0392. Admin untouched.
