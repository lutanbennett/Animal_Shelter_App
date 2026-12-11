-- consumer: src/app/bills/correct-actions.ts, src/app/bills/general/page.tsx, src/app/bills/utilities/page.tsx, src/lib/permissions/cards.ts, src/lib/permissions/catalogue.ts, src/app/management/expenses/page.tsx
--
-- #bedit, the correction path and the void, on top of 0519's columns. Three things, one file:
--   1. supplier_locations.suburb (#subrb's schema task; 0519 left it out). Nullable, and the full address is untouched.
--   2. A NEW ACTIVITY bills.correct and a NEW CARD correct_bills (Lutan, 2026-10-24: only a card grants anything). The card
--      grants bills.correct plus bills.utilities and bills.general, because correcting a bill means opening the two bill pages and
--      reading the rows, and those pages and their policies ask those two activities. Admin is not touched: it sits outside the cards.
--      Changing or voiding a bill is an UPDATE, so the update policy now asks bills.correct as well as the table's own activity.
--      A holder of the ordinary Bills card can still file and read, and can no longer change a filed bill.
--   3. The expense report, the less-precise count and the month-only count leave voided bills out. They are SQL functions, so every caller
--      is right at once. Each keeps its has_permission('reports.expenses', 'read') check first and its owner, exactly as before.
--      expense_waiting_count reads neither bill table (inbox and stock deliveries only), so it is unchanged.
-- Re-runnable. Nothing is given to any role.

alter table public.supplier_locations add column if not exists suburb text;
comment on column public.supplier_locations.suburb is
  'The suburb or district, so a supplier with several branches can be told apart in a list (San Sai, Hat Yai). Optional. The full address stays in its own column.';

-- card_grants and permission_activities are the shared catalogue and record_audit() stamps from the request's shelter header (0402);
-- a migration has no header, so stamp the audit rows with the first shelter for this transaction only (as 0501 does).
select set_config('request.headers', json_build_object('x-shelter-id', (select id::text from shelters order by created_at, id limit 1))::text, true);

insert into permission_activities (key, kind, area, sort)
values ('bills.correct', 'yesno', 'maintenance', 99)
on conflict (key) do update set kind = excluded.kind, area = excluded.area, sort = excluded.sort;

insert into card_grants (card, activity, level) values
  ('correct_bills', 'bills.correct', 2),
  ('correct_bills', 'bills.utilities', 2),
  ('correct_bills', 'bills.general', 2)
on conflict (card, activity) do update set level = excluded.level;

insert into card_features (card, feature_id)
select 'correct_bills', cf.feature_id from card_features cf where cf.card = 'bills'
on conflict (card) do update set feature_id = excluded.feature_id;

select set_config('request.headers', '', true);

-- Policies: read, add and remove as before; change (which includes voiding) also asks bills.correct.
drop policy if exists utility_bills_perm on public.utility_bills;
drop policy if exists utility_bills_select on public.utility_bills;
drop policy if exists utility_bills_insert on public.utility_bills;
drop policy if exists utility_bills_update on public.utility_bills;
drop policy if exists utility_bills_delete on public.utility_bills;
create policy utility_bills_select on public.utility_bills for select to authenticated using ((select has_permission('bills.utilities')));
create policy utility_bills_insert on public.utility_bills for insert to authenticated with check ((select has_permission('bills.utilities')));
create policy utility_bills_update on public.utility_bills for update to authenticated
  using ((select has_permission('bills.utilities')) and (select has_permission('bills.correct')))
  with check ((select has_permission('bills.utilities')) and (select has_permission('bills.correct')));
create policy utility_bills_delete on public.utility_bills for delete to authenticated using ((select has_permission('bills.utilities')));

drop policy if exists general_bills_perm on public.general_bills;
drop policy if exists general_bills_select on public.general_bills;
drop policy if exists general_bills_insert on public.general_bills;
drop policy if exists general_bills_update on public.general_bills;
drop policy if exists general_bills_delete on public.general_bills;
create policy general_bills_select on public.general_bills for select to authenticated using ((select has_permission('bills.general')));
create policy general_bills_insert on public.general_bills for insert to authenticated with check ((select has_permission('bills.general')));
create policy general_bills_update on public.general_bills for update to authenticated
  using ((select has_permission('bills.general')) and (select has_permission('bills.correct')))
  with check ((select has_permission('bills.general')) and (select has_permission('bills.correct')));
create policy general_bills_delete on public.general_bills for delete to authenticated using ((select has_permission('bills.general')));

-- The three expense functions, identical to 0321 / 0514 / 0515 except that a voided bill is left out.
create or replace function public.expense_report(p_from date, p_to date)
  returns table (
    source text, row_id uuid, bill_date date, kind_id uuid, kind_label text, parent_label text, amount numeric,
    covers_month date, note text, receipt_file_id text, receipt_count integer
  )
  language plpgsql stable security definer set search_path = public
as $$
begin
  if not coalesce((select has_permission('reports.expenses', 'read')), false) then
    raise exception 'reports.expenses is needed to read the expense report' using errcode = '42501';
  end if;

  return query
  with rows as (
    select 'utility_bill'::text as src, u.id as rid, u.bill_date as d, u.kind_id as k, u.amount as amt, u.covers_month as cm, u.note as nt
      from utility_bills u where u.voided_at is null
    union all
    select 'general_bill', g.id, g.bill_date, g.kind_id, g.amount, null::date, g.note
      from general_bills g where g.voided_at is null
    union all
    select 'maintenance_bill', m.id, m.bill_date, (select bk.id from bill_kinds bk where bk.key = 'maintenance'), m.amount, null::date, m.note
      from maintenance_bills m
    union all
    select 'stock_delivery', s.id, coalesce(s.bill_date, (s.received_at at time zone 'Asia/Bangkok')::date), s.kind_id, s.amount, null::date, s.note
      from stock_deliveries s
    union all
    select 'stock_receipt', r.id, (r.received_at at time zone 'Asia/Bangkok')::date,
           (select bk.id from bill_kinds bk where bk.key = case r.item_kind when 'medication' then 'medicine' else 'food' end),
           r.cost, null::date, r.note
      from stock_receipts r
     where r.delivery_id is null and r.cost is not null
    union all
    select 'clinic_visit', v.id, (v.appointment_date at time zone 'Asia/Bangkok')::date, null::uuid, v.cost, null::date, null::text
      from clinic_visits v
     where v.archived_at is null and v.status <> 'cancelled' and v.cost is not null
  )
  select x.src, x.rid, x.d, x.k, bk.label, pk.label, x.amt, x.cm, x.nt,
         case when x.src = 'clinic_visit' then null::text
              else (select a.drive_file_id from attachments a where a.owner_type::text = x.src and a.owner_id = x.rid order by a.uploaded_at limit 1) end,
         case when x.src = 'clinic_visit' then 0
              else (select count(*)::int from attachments a where a.owner_type::text = x.src and a.owner_id = x.rid) end
    from rows x
    left join bill_kinds bk on bk.id = x.k
    left join bill_kinds pk on pk.id = bk.parent_id
   where x.amt is not null
     and (x.k is not null or x.src = 'clinic_visit')
     and x.d >= p_from and x.d <= p_to
   order by x.d desc, x.rid;
end;
$$;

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
      select u.date_precision as p, u.bill_period as bp, u.amount as amt, u.kind_id as k from utility_bills u where u.bill_date is null and u.voided_at is null
      union all
      select g.date_precision, g.bill_period, g.amount, g.kind_id from general_bills g where g.bill_date is null and g.voided_at is null
    ) r
   where r.amt is not null and r.k is not null
     and (r.p = 'none' or (r.bp >= p_from and r.bp <= p_to))
   group by r.p order by r.p;
end;
$$;

create or replace function public.expense_month_only(p_from date, p_to date)
  returns table (bill_month date, kind_id uuid, kind_label text, parent_label text, bills integer, total numeric)
  language plpgsql stable security definer set search_path = public
as $$
begin
  if not coalesce((select has_permission('reports.expenses', 'read')), false) then
    raise exception 'reports.expenses is needed to read the expense report' using errcode = '42501';
  end if;
  return query
  select r.bp, r.k, bk.label, pk.label, count(*)::int, coalesce(sum(r.amt), 0)
    from (
      select u.bill_period as bp, u.amount as amt, u.kind_id as k from utility_bills u where u.bill_date is null and u.date_precision = 'month' and u.voided_at is null
      union all
      select g.bill_period, g.amount, g.kind_id from general_bills g where g.bill_date is null and g.date_precision = 'month' and g.voided_at is null
    ) r
    left join bill_kinds bk on bk.id = r.k
    left join bill_kinds pk on pk.id = bk.parent_id
   where r.amt is not null and r.k is not null and r.bp >= p_from and r.bp <= p_to
   group by r.bp, r.k, bk.label, pk.label
   order by r.bp desc, bk.label;
end;
$$;

notify pgrst, 'reload schema';
