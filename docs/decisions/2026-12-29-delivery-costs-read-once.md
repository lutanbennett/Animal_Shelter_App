# Delivery prices are read once, not once per delivery line (#9b0vq t4)

**Cause.** Since 0558, `item_latest_delivery_cost` calls `receipt_line_cost()` for every delivery line ever recorded. It is a
security-definer function, so it is not inlined, and each call asks `has_permission()` again. `diet_forecast()` joins that
view, so it costs the same however short the window, and `cashflow_forecast()` calls it once per month.
`stock_diet_forecast()` never reads the view, which is why it is fast.

**Fix (0660).** `receipt_line_costs()` returns every line amount in one call with the same rule as `receipt_line_cost()`,
and the view joins it. `diet_forecast()` also reads the view once, in a `materialized` CTE. `cashflow_forecast()` is
unchanged: six cheap calls are about 1.8 s, and one call split by month would have meant rewriting its month arithmetic.

**Proof (dev, rolled back).** 600 extra diet assignments and 1,500 delivery lines reproduce production's times. Old and new
`cashflow_forecast()`, `diet_forecast()` and the view return identical rows for 1, 4 and 6 months. Dev timings are not
production timings; the production reading follows the release.

| | old | new |
|---|---|---|
| `diet_forecast()`, any window | 1.66-1.69 s | 0.29-0.31 s |
| `cashflow_forecast()`, 1 month | 1.77 s | 0.36 s |
| 4 months | 6.79 s | 1.24 s |
| 6 months | 10.22 s | 1.84 s |

A window of about two years or more could still pass the 8 s limit, since the forecast is still asked month by month.
