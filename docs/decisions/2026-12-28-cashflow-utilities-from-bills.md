# Cashflow: the timeout, and utilities forecast from their bills (#9b0vq t4, t5)

**The timeout was not the bills.** Read in production on 2026-12-28 (Lutan's Chrome, read only): with a six-month custom window,
the main forecast (`cashflow_forecast` alone) failed with the same statement timeout as the billed table, while 90 days loaded and
Expenses (which reads `expense_report()` for a whole year) loaded. On dev, `diet_forecast()` joined the `resident_current_state`
view inside a nested loop and worked the view out again for every diet line. 0655 reads it once, in `diet_forecast()` and
`medication_forecast()`. Splitting the window into one call a month was tried first and dropped: it did not reduce the cost.
The `stock_*_forecast()` purchasing copies have the same join and are **found, not fixed**.

**Utilities** (0654, `utility_forecast_kinds()`), estimated, per utility type rather than per meter (production has no
`bill_accounts`): the last six complete months, a bill counted in the month it covers; each type's total divided by the months
from its first billed month to the latest month any utility was billed, gaps included.

**Not counted twice:** a Fixed outgoings line can name the utility it is for (`fixed_outgoings.bill_kind_id`); a line with none
whose label is exactly the type's name (any language) counts too. While such a line applies, its figure is used and the bill
average is left out. A line for "Utilities" stands for all of them. The page names what was estimated and what was stood in for.

**Access:** the function asks `reports.cashflow` and returns totals only, so View cashflow forecasts utilities without opening
any bill. `expense_report()` would have needed `reports.expenses`, and utilities would have silently vanished for that card.
