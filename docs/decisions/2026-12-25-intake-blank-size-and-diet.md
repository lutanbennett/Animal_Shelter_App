# Intake with a blank size and a blank diet (#intkb t1, migration 0634)

Lutan, 2026-12-24: *"ok they can be blank, if size is not set the calculation should be their diet based on medium size, that gives us the average"*.

## Inventory: what reads `residents.size`, and what it does with null

`residents.size` has been a **nullable** `resident_size` column since 0051 (no `not null` at table level). Every database function that works out a meal or forecast already reads `coalesce(r.size, 'Medium')`, so **nothing needed changing there**:

- diet readers and forecasts: 0239, 0254, 0258 (`special_diet_list`, `diet_forecast`, `stock_diet_forecast`), 0242 (intake read recipes), 0264 (reader kept) - null is Medium.
- public views / profile views (0051, 0342, 0343) and the report explorer (0618 and later) only display or group by size; null shows as blank / its own group.
- `resident_diets` is read by joining, so a resident with no diet row appears on no meal list and in no forecast.

## The one blocker

`record_intake()` (0248) raised "Choose a diet for the new resident" when `p_diet_id` was null. 0634 removes that refusal and writes the `resident_diets` row only when a diet is given. **Signature unchanged** (same 28 parameters, `p_size` and `p_diet_id` already defaulted null), so old callers keep working.

## Left for t2 / t3

- A resident with a blank diet is on **no** meal list or forecast (no row, so no medium-size average either). The ruling's "based on medium" covers a missing size; t3 should decide how a missing diet is shown. 
- App code: `src/app/residents/new/actions.ts` may still require a diet in its own validation; that is t2's form.
- Harness `supabase/harness/0634_intake_blank_size_and_diet_harness.sql` runs as an authenticated login holding `resident.register`; it proves nothing about anon (record_intake is not granted to anon).
