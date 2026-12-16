# The Expenses download says whether each bill has a payment slip (#bphfl t9)

- **Presence, not a link.** The file has no receipt links either, and `expense_report()` returns a slip count, not a file. A new
  last column, `Payment slip`, reads `yes` or `no`. A vet visit's typed cost is not a bill, so it is blank; so are the totals rows for bills dated
  only to a year or unreadably.
- **0549** adds `payment_slip_count` to `expense_month_only()`. Without it a month-only bill with a slip would have read `no`.
- **The bills lists' own download (`/bills/export`) is unchanged.** It was not asked for.
- **There is no bill printout in the app.** "The printed bill" named a view that does not exist. The bill card on `/bills/list` already shows the
  slip (t5) and stays visible under print media (checked). Nothing new was built. Lutan, 2026-12-16: "card is enough" (#bphfl t11, closed).
- **Controls:** none added. The existing download link sits on a page that asks `reports.expenses` at read, the same as the route.
- **Filing the existing screenshots (t6, t10) waits** on the production bills load (`#blimp` t29) and on where the files are.

## Proof
`supabase/harness/month_only_payment_slip.sql` (rolled back). Driven on dev with a login holding only `view_expenses`, and Admin: the
downloaded file read `yes` for a dated and a month-only bill with a slip and `no` for one without. The proof bills (note `bphfl-proof …`) stay on dev.
