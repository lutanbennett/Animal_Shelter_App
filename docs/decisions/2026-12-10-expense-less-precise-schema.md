# 0514: expense_less_precise() applied (2026-12-10, #bdate)

The SQL is the one written in `2026-12-10-bill-date-precision-app.md`, taken verbatim as `0514_expense_less_precise.sql`
(0512 and 0513 had merged, so 0514 was next).

**What the earlier harness left unproved, now proved.** `supabase/harness/expense_less_precise.sql` sets `request.jwt.claims`
(role authenticated) **and `request.headers` `x-shelter-id`**: `has_permission()` runs as `rls_definer`, so RLS on `user_roles` and
`role_permissions` hides a login's cells unless the shelter header is set. Without it a holder was refused 42501 too, which looked like
a faulty function and was the harness. With it: a login holding `reports.expenses` at read gets rows (month, year, none, correct
sums; a day-dated bill never appears), a login without it gets 42501, anon gets "permission denied".

**Owner.** CI's tenancy check refused a postgres-owned definer function (BYPASSRLS skips shelter policies). 0514 now ends with `alter function ... owner to rls_definer`, like expense_report; re-proved: the harness holder now sees only its own shelter's bills (the earlier run had also counted another bill on dev).

**Driven page.** A login holding only `view_expenses` on `/management/expenses` now prints the "Not in the dated figures above" line
with month, unreadable and year bills; the "cannot yet count them" line is gone.

**Not decided here.** Whether a month-only bill counts inside its month (flagged) rather than staying in the undated line changes the
figures; it is a `buildable` task on `#bdate` with the options and a recommendation (count it, flagged).

**Release.** Applied to dev only. Production gets it with the next release's migrations (Lutan's step); the release note
goes in that release PR, not here.
