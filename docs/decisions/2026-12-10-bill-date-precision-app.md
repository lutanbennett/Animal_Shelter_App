# Bill date precision, app half (`#bdate`)

Schema was `0511` (`2026-12-09-bill-date-precision.md`): `bill_date` is set only for a known day, `bill_period` holds the first of a
month or 1 January, `date_precision` is `day|month|year|none`. This is the form, the import and the readers.

## The control (bill form)
`src/components/BillDateField.tsx`: a "How well can you read the date?" select (The full date / Only the month / Only the year / I cannot
read it) and, beside it, the input that precision needs (day input, month input, year number, or a one-line note that nothing will be
recorded). Used by the utility form and by the inbox card, **only when the chosen kind files as a general or utility bill**: those are the two
tables that carry precision. Every other action on a card (match to a delivery, a visit, a job; Save draft) keeps the day, and a draft
saved with a month/year/none selected keeps no date (the inbox card has no precision column; a draft is not a bill).
The server actions (`recordGeneralBill`, `fileCardAsUtilityBill`, `recordUtilityBill`) send **all three columns every time**
(`formDateColumns`), never leaning on the column defaults. A blank DAY still means today, as it did; a blank month/year is refused
(`dateInvalid`), not guessed. Activities asked are unchanged: `bills.general` and `bills.utilities`, read from the actions.

## The import
`importDate` (`src/lib/bills/date-precision.ts`), the `date` column of the same strict template (no column added):

| Cell | Becomes |
|---|---|
| `2026-11-03` | day |
| `06/2024`, `2024-06` | month, `bill_period` 2024-06-01 |
| `2024` | year, `bill_period` 2024-01-01 |
| `unreadable`, `not legible`, `none` | none |
| `24/11` (day and month, no year) | none, and the note gets `Date on the receipt: 24/11 (no year)`, following 0511 |
| blank, `13/2024`, `32/11`, anything else | refused (`dateInvalid`) as before. Blank is refused on purpose: "unreadable" must be said, not defaulted. |

Proof: `import.test.mjs`, a fixture with one of each of the four shapes plus the refusals.

## The readers
General and utility lists print the day, "Jun 2024", "2024" or "Date not readable" (`billDateText`), ordered with undated bills last.
Nothing else under `src/` reads these two tables' `bill_date` (maintenance and delivery bills are other tables, unchanged).

## The reports: delivered as app side + SQL written down, NOT as a migration
**`expense_report` (0317/0321) filters `x.d >= p_from and x.d <= p_to`, and a null date is neither, so an undated bill drops out
silently.** The bill tables are readable only to the activities that write them, so the expenses page cannot count them itself.
This stream may not take `0512` (held by `labels-views-schema`), so:

* the page now also calls `expense_less_precise(p_from, p_to)` and, when it returns rows, prints "Not in the dated figures above: N bills
  (฿X) where only the month is known / only the year is known / the date cannot be read";
* **while that function does not exist the page says so** ("Bills whose date is only a month, only a year or unreadable are left out of
  these figures, and this page cannot yet count them"). It never shows a clean report that is not one;
* the totals are untouched; the recommendation in 0511's note (a month-only bill counting in its month, flagged) is **not** built: it
  changes the figures and is Lutan's, so it is a follow-up task.

The SQL, run in a `begin…rollback` harness on dev with five planted rows (two month, one year, one none, one day), proved: month = 2
bills/300, year = 1, a day bill never appears, another year's range does not leak. **The harness replaced the `has_permission` guard
with `true`**: a caller with no shelter header could not satisfy it on dev, so the guard's behaviour is not proved here; it is the same
line `expense_report` uses.

```sql
create or replace function public.expense_less_precise(p_from date, p_to date)
  returns table (date_precision text, bills integer, total numeric)
  language plpgsql stable security definer set search_path = public
as $$
begin
  if not coalesce((select has_permission('reports.expenses', 'read')), false) then
    raise exception 'reports.expenses is needed to read the expense report' using errcode = '42501';
  end if;
  return query
  select r.p, count(*)::int, coalesce(sum(r.amt), 0)
    from (
      select u.date_precision as p, u.bill_period as bp, u.amount as amt, u.kind_id as k from utility_bills u where u.bill_date is null
      union all
      select g.date_precision, g.bill_period, g.amount, g.kind_id from general_bills g where g.bill_date is null
    ) r
   where r.amt is not null and r.k is not null
     and (r.p = 'none' or (r.bp >= p_from and r.bp <= p_to))
   group by r.p order by r.p;
end;
$$;
revoke all on function public.expense_less_precise(date, date) from public, anon;
grant execute on function public.expense_less_precise(date, date) to authenticated, service_role;
```
An unreadable bill (`none`) has no year, so it is shown in every year's view; that is the truthful reading.
Header for the migration: `-- consumer: src/app/management/expenses/page.tsx`.

## Found, not fixed
* `/management/expenses` still groups by `bill_date.slice(0, 7)`; safe, because the view only returns dated rows.
* No `_th` column read was touched (`#mulng`'s).

## Release note
Not added: the reporting half is outstanding (the function above is not applied), and `CLAUDE.md`'s truth rule forbids a note that
promises honest reports. The note belongs to the PR that applies the function.
