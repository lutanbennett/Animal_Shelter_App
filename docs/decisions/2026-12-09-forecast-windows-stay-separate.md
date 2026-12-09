# Forecast windows stay separate: stock 7/30, money 30/90

Item `#9b0vq` clause (d). Already decided once (2026-10-09,
`2026-10-09-dashboard-and-cashflow-follow-ups-sorted.md`); the backlog tail
kept reading it as open, so this records it with the evidence.

- `FIXED_FORECAST_DAYS = [7, 30]` (`forecast-window.ts`): read by Diets,
  Medications, VaccineStockSection. Cashflow and Purchasing import from the
  same file but only use `isoDatePlus` and the custom-window parser, not the
  constant, so they are unaffected by it.
- `CASHFLOW_FIXED_DAYS = [30, 90]` (`cashflow.ts`): Cashflow only.
- Why they diverged: 7 days of outgoings is not an actionable figure (rent
  and salaries are monthly), and moving the shared constant would reshape
  Diets and Medications.

**Chosen: keep them separate.** A manager buying food or medication asks
"what do I need this week and this month"; 7/30 fits. A manager planning
money asks "this month and this quarter"; 90 days of diet quantities is
longer than food is bought for, and 7 days of outgoings is noise. One
shared set would be wrong for one side either way. Change made: comments on
both constants so the divergence is visibly deliberate. Nothing on screen
moved. Clauses (a) and (b) of `#9b0vq` still wait on cost history.
