# Forecast against actuals, and why there is no per-clinic average yet (#9b0vq, 2026-12-24)

**Open question 1: is a past month's forecast asked or stored?** Asked. `cashflow_forecast(p_from, p_to)` takes any dates, so
the cashflow page calls it for the last six complete months and says plainly that the figure is *what today's rules and prices
say that month should have cost*, not a number kept at the time. A kept snapshot would be a table and a migration; none was
built. If Lutan wants "what we believed in October", that is a later, separate decision.

- **Billed** is `expense_report()` (read with `allRowsResult`, so past 1,000 rows is safe), summed by bill date.
- **Fixed outgoings** are folded into the forecast side, as on the forward view. The clinic line is the RPC's own (booked
  visits only): `clinicForecast` deliberately does not forecast the past.
- **Left out is not zero.** A month whose forecast sums to nothing shows "no forecast", not 0, and has no difference.
  Billed includes things the forecast never counts (owner-supplied medicine, #rxcap; one-off repairs), and the page says so.
- **Card rule, no new card.** Drawn only when the login holds `reports.expenses` at read (what `expense_report` asks itself)
  on top of `reports.cashflow`, which the page already needs.
- The first-version view is a table beside the forward chart, not a second chart series.

**Open question 2: per-clinic visit average.** Not built: the data does not support it. Measured on dev, 2026-12-24: 42 live
visits, 16 with a cost (bill lines), only 4 with a clinic recorded, 3 clinics, **1 visit with both**. Dev is synthetic, so
the real reading is on production, which a worktree cannot read. What is missing: visits linked to a clinic *and* costed,
several per clinic. `vet_visit_estimate` stays, and the forecast's overall actual mean (`clinicUnitCost`, three or more
invoiced visits) already replaces it once invoices exist. Revisit when production shows several costed visits per clinic.
