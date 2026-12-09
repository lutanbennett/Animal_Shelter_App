-- consumer: none
-- SCHEMA half of backlog item #bdate: a bill says how precisely its date is known - day, month, year or not at all.
-- Decision file: docs/decisions/2026-12-09-bill-date-precision.md. NOTHING IN src/ READS THIS YET (the app half's).
--
-- THE DESIGN CHOICE: bill_date becomes NULLABLE and holds a date ONLY when the day is known. A month-only or year-only bill keeps
-- what is known in bill_period (the first day of that month, or 1 January of that year), a DIFFERENT column, so no reader can pick up
-- an invented day by reading bill_date. Precision is date_precision: 'day' | 'month' | 'year' | 'none'.
-- A day and month with no year (the shelter's one "24/11") cannot be held and degrades to 'none'; its text goes in note.
--
-- A check constraint ties the three columns together so no row can be inconsistent:
--   day   -> bill_date set, bill_period null
--   month -> bill_date null, bill_period = first of a month
--   year  -> bill_date null, bill_period = 1 January
--   none  -> both null
-- DEFAULTS: existing rows become 'day' (every one has a known day, bill_date is untouched). A new row also defaults to 'day' and
-- bill_date keeps its current_date default, so code that does not know this column behaves exactly as before; the app half must send
-- date_precision explicitly and must NOT rely on either default.
-- Only general_bills and utility_bills: maintenance_bills and stock_deliveries are already nullable (null means "not typed") and
-- have no evidenced need for month/year, so they are out of scope.
-- The expense report functions (0317, 0321) are NOT rewritten: they filter on bill_date, so an undated bill is left out of a dated
-- range until the app half adds an "undated" line. No such row exists yet. Re-runnable. To undo: drop the constraints and columns.

do $$
declare t text;
begin
  foreach t in array array['general_bills', 'utility_bills'] loop
    execute format('alter table public.%I add column if not exists date_precision text not null default %L', t, 'day');
    execute format('alter table public.%I add column if not exists bill_period date', t);
    execute format('alter table public.%I alter column bill_date drop not null', t);
    execute format('alter table public.%I drop constraint if exists %I', t, t || '_date_precision_chk');
    execute format($f$alter table public.%I add constraint %I check (
      date_precision in ('day', 'month', 'year', 'none')
      and case date_precision
        when 'day'   then bill_date is not null and bill_period is null
        when 'month' then bill_date is null and bill_period = date_trunc('month', bill_period)::date
        when 'year'  then bill_date is null and bill_period = date_trunc('year', bill_period)::date
        else bill_date is null and bill_period is null end)$f$, t, t || '_date_precision_chk');
    execute format('comment on column public.%I.bill_date is %L', t, 'The day on the bill. Null unless date_precision = day: never an invented day.');
    execute format('comment on column public.%I.bill_period is %L', t, 'First day of the month (precision month) or 1 January (precision year) when the day is unknown.');
  end loop;
end $$;
