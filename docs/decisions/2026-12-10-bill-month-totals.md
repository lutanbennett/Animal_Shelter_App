# A month-only bill counts in its month, starred (#bdate task 5)

Recommendation on record in 0511's note, built as written: a bill known only to its month counts in that month's figure and is flagged.

- **Migration 0515** adds `expense_month_only(from, to)`: month-only utility and general bills per month and type. `expense_less_precise` (0514) returns one total per precision, which cannot feed a per-month figure, so a second function was the honest fix. Additive, re-runnable, owned by `rls_definer`, asks `reports.expenses` at read.
- **Page shape:** the month heading gets a star, a line under it says how many bills and how much rest on a month-only date, and each such month lists one italic "month only" row per type. The year total and the by-type table include them, with one sentence saying so. No new report surface.
- **The old finding closes:** `/management/expenses` still groups dated rows by `bill_date.slice(0, 7)`, still safe because `expense_report` returns dated rows only; month-only bills come from their own function keyed on `bill_period`, so none is ever grouped by a null date.
- **Year-only and unreadable** bills stay in the "Not in the dated figures" line, unchanged. If 0515 is not applied, the page falls back to listing month-only bills there as before.
- Release note written for the whole #bdate change.
- Found, not fixed: maintenance bills and stock deliveries have no precision columns, so they are never month-only.
