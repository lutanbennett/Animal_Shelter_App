# 2026-12-24 — Report explorer schema (#xprpt t1, migration 0618) and the specification for t2

Spec is Lutan's of 2026-12-23 (acceptance 1-7, adjustments a-d in the backlog item). This is the schema half; the page is t2.

## What exists
All SECURITY INVOKER, no dynamic SQL. User input is only ever a compared value, never a name in SQL.

| Function | Use |
|---|---|
| `explorer_totals(subject, metric, dimension='none', grain='month', filters='[]', from, to)` | jsonb: `{subject, metric, dimension, grain, from, to, buckets:[{bucket,value,count}], total, row_count, left_out:[{reason,count}]}` |
| `explorer_rows(subject, metric, dimension, grain, bucket, filters, from, to, limit=50, offset=0)` | jsonb: `{total_count, limit, offset, rows:[{row_id, link_id, date, label, a, b, c, value}]}`; limit capped at 200. `bucket` is a bucket string from totals (`All` for dimension `none`; `YYYY-MM-DD` of the period start for `time`) |
| `explorer_rowset`, `explorer_base`, `explorer_left_out`, `explorer_row_ok` | helpers; callable, but the page uses the two above |

Every function raises **22023** for an unknown subject, metric, dimension, grain, filter field or operator, before reading a row. A subject whose card is not held raises **42501** with a message naming the card (never zero).

## Allowlist (t2 must offer exactly these)
| Subject | Card asked (read) | Metrics | Dimensions (plus `none`, `time`) | Filter fields |
|---|---|---|---|---|
| `expenses` | `reports.expenses` | `total`, `count`, `vat` | `kind`, `parent_kind`, `supplier` | same three |
| `residents` | `resident.record` | `arrivals` (intake date), `adoptions` (Adopt placement), `deaths` (Deceased placement) | `species`, `sex`, `size` | same three |
| `clinic_visits` | `medical.visits` | `visits` | `status`, `doctor`, `species` | same three |

Grains: `day`, `week`, `month`, `year`. Filter operators: `eq`, `neq` (value a string) and `in` (value a list of strings). Filter shape: `[{"field":"species","op":"in","value":["dog","cat"]}]`. Dates are Bangkok calendar days. Money goes through `expense_report()` (0583), so totals match the Expenses page and do not show zero for view-only logins.

## What each total leaves out (adjustment d)
Returned in `left_out`, to be printed beside the total: expenses = bills known only to the month (`expense_month_only`), residents/arrivals = residents with no intake date, clinic_visits = archived visits in range. Not counted for expenses: bill lines with no kind (reading them needs `bills.all`; `expense_report` already excludes them). t2 should say so in words.

## Saved views
`saved_dashboard_views(id, shelter_id, owner_id, scope 'personal'|'shelter', name, definition jsonb, created_at, updated_at)`. `definition` shape (t2/t4 own it): `{"chartType":"bar|line|area|donut|table","subject","metric","dimension","time_grain","filters":[...],"from","to"}`. Personal views: owner only, no card. **Shelter-wide views: readable by the shelter, but written by nobody**; t4 adds the card and the write policy. No card was added here. Opening a view whose subject card the login lacks gets 42501, which the page should turn into a sentence.

## Security notes
- The five policies on the new table do not resolve through `has_permission()` (personal views need no card, by adjustment b), so they are declared in `docs/hard-coded-security-registry.json` with reasons. They gate only saved chart settings; every figure is re-checked by the subject card in the function. `check-hard-coded-security.mjs` prints clean.
- Isolation proof: `supabase/harness/report_explorer.sql`, run with `role authenticated` and `request.jwt.claims` carrying `role`. **Gotcha found:** claims with no `role` key make `is_trusted_caller()` true and stand every shelter policy aside (first run returned another shelter's 258 rows).

## Not done / for the planner
Adoptions, deaths, expenses and clinic-visit data are covered by the same code path but the harness seeds only residents (arrivals); expense and clinic bodies are proved for card refusal only. A fuller seeded proof belongs with t2.
