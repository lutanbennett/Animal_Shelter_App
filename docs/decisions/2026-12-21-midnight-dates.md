# 2026-12-21: the shelter's day in the database (`#regst` t6, migration 0593)

**Fault.** Supabase's session zone is UTC, so between 00:00 and 07:00 Thai `current_date` is still yesterday. A bill saved with
no date, a payment with no paid-on date, the "live" test in `bill_payees` and the overdue test in `vaccination_due` and
`blood_test_next_due` all used that day (`2026-12-20-time-zone-report.md`, F1, proof P2).

**Live list, read from dev's catalogue (not the files).**

| Object | Means the shelter's day? | Done in 0593 |
|---|---|---|
| default `bills.bill_date`, `bill_remittances.paid_on` | yes | `shelter_today()` |
| `save_bill`, `remit_bills` (`coalesce(..., current_date)`) | yes | `shelter_today()` |
| `bill_payees` (live window) | yes | `shelter_today()` |
| `vaccination_due`, `blood_test_next_due` (overdue) | yes | `shelter_today()` |
| `assign_pending_photo`, `close_deposit`, `receive_invoice`, `records_awaiting_document` (written `Asia/Bangkok`) | yes | `shelter_time_zone()` |
| `purge_donation_tax_ids` (nightly purge) | no: retention, harmless to a day | left |
| `trial_seed_sample_core` (sample rows) | no real record | left |
| `shelter_time_zone()` itself, `shelter_region()` fallback, `shelters.time_zone` default | the single source / stored default | left (`#regst` t7) |
| every `now()` default | instants, not days | left |

**Method.** The migration is the live function and view bodies with only those tokens swapped, so nothing else in them moved.
Views keep `security_invoker`; `create or replace` keeps grants and the file restates them (authenticated and service_role
SELECT, as live) for the grant lint. **No grant changed, nothing signed-out visitors can call changed**, so `check-public-views.mjs`
is untouched.

**Proof.** `scripts/check-midnight-dates.mjs` (dev, `begin ... rollback`) puts the session in a zone whose `current_date` differs
from `shelter_today()` right now (the same fault as 01:00 Thai with a UTC session), inserts a bill and a payment with no date,
and requires both to carry the Thai day; it also fails if any of the ten objects names `current_date` or `Asia/Bangkok` again.
It is separate from `check-shelter-dates.mjs`, which makes no network call by design.

**Production.** Gets the migration before the code; the app does not read anything new.
