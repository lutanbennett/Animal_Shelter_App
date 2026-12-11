# Bills: audit triggers, void and VAT columns (#bedit schema half)

Migration `0519_bills_audit_void_vat.sql`. Additive, `-- consumer: none`; the correction path, void screen and card are the second half of `#bedit`.

**The audit triggers come first in the file.** `general_bills` and `utility_bills` had no `audit_*` trigger (58 other tables do). A correction path shipped before the trigger would discard the before-image the whole decision rests on. They are attached exactly as `record_audit()`'s siblings are; `record_audit()` is untouched.

## Why the correction reason is a column on the row, not a parameter of `record_audit()`

- `record_audit()` copies whole rows (`to_jsonb(old) - v_skip`, `to_jsonb(new) - v_skip`), so `correction_reason` rides in `new_row` for free and the previous reason in `old_row`.
- `record_audit()` is shared by 58 tables; teaching it a reason parameter would put all of them at risk to serve one screen.
- `audit_log` is Admin-only in RLS, so a Management user could not read back their own reason if it lived only in the log. On the row, anyone who can see the bill sees it.
- Null is correct on the original insert; refusing an empty reason at edit time is the app's job.

## Why there is no CHECK tying `vat_amount` to `amount`

Gross x 7/107 reproduces the stated VAT to the satang on 74 of the 82 rows in his file that state one. The eight exceptions are part-exempt grocery baskets: real invoices a constraint would reject. 7/107 stays a check on what the converter extracts, never a rule in the database. `amount` stays the gross; net is computed, never typed. No flag, no rate column, no supplier default (his words, 2026-12-11: *"Gross and VAT... The flag is not required in this case."*). The only constraint is a sanity one: `0 <= vat_amount <= amount`.

## Judgement calls

- `duplicate_of` is a self-reference per table. A general bill duplicating a utility bill is not a real case: the two have different shapes (utility is cost for a covered month) and are entered on different screens.
- Cheap database rules added: a void needs a non-blank reason (and `voided_by`/`voided_at`/`void_reason` come together); a bill cannot duplicate itself; a voided bill cannot be re-voided or restored (`bills_void_once` trigger, same shape as `0168`'s). These are checks the app would otherwise have to remember.
- No card here: a card with no screen grants nothing and would fail `card-grants-applied`. Expense functions are not changed to skip voided rows; nothing writes `voided_at` until the void screen, which carries that change.
- Proved in a rollback harness (`supabase/harness/0519_bills_audit_void_vat_harness.sql`) on `general_bills`; `utility_bills` gets identical DDL from the same loop.
