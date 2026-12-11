# bill-tables-counts: a report-only production count (#bbase task 7)

**Decided 2026-12-11 (stream `bills-production-counts`).** `scripts/lib/readonly-checks.mjs` gained one named check,
`bill-tables-counts`, counting `premises`, `bill_kinds`, `bill_accounts`, `suppliers` and `supplier_locations`.

- **Report only, asserts no figure.** Nobody has measured production, so any asserted number would go red on its first run.
- **Not role-shaped and says nothing about access**: counts of rows, nothing else.
- **Step zero:** no existing check named any of the five tables (grep of the file, 2026-12-11).
- **Proved on dev only** (`--env test`). The production run is the planner's; a worktree cannot read production.
