# The stock forecast leaves out owner-supplied prescriptions (#rxcap t8, migration 0560)

2026-12-17. A prescription marked `owner_supplied` (0559; null = no) is not counted: the owner brings it, so none of it
leaves the cupboard and none needs buying.

- **Two functions, not one.** `medication_forecast()` and its security-definer copy `stock_medication_forecast()`
  (0143), which is what the purchasing page calls. 0284 says a change to the arithmetic is made in both.
- **`cashflow_forecast()` follows by itself**: it calls `medication_forecast()`, so forecast medication cost leaves these
  courses out too.
- A medicine whose only courses are owner-supplied drops out of the forecast, as one with no course does.
- Nothing else changes: the medication round and dose lists still show an owner-supplied course, because it is still given.
- Nothing writes the mark yet; that is the form (t5). Until then the figures are unchanged.
- Proof: `supabase/harness/forecast_owner_supplied.sql`. With 0284's bodies put back it fails, counting 3 courses of 3.
