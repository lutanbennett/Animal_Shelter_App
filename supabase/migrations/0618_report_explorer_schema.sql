-- consumer: none
-- #xprpt t1: the report explorer's schema. Three SECURITY INVOKER functions and one table; no new card, no dynamic SQL.
--   explorer_base(subject, metric, from, to)   one fixed query per subject, a card asked FIRST, rows in a common shape (a, b, c = the three groupings)
--   explorer_rowset(...)                        validates every name against a CASE allowlist, applies the filters and the bucket
--   explorer_totals(...)                        jsonb: buckets, total, and what the total leaves out (adjustment d)
--   explorer_rows(...)                          jsonb: the paginated source rows behind one bucket (the drill-through)
--   saved_dashboard_views                       personal views by owner; shelter-wide views are t4's (new card), so nobody may write one yet
-- An unknown subject, metric, dimension, grain, filter field or operator raises 22023 before any row is read. User input is only ever a
-- compared VALUE (parameter), never a name joined into SQL, so there is nothing to inject into. INVOKER means shelter rows stay behind 0392's
-- restrictive policies; money goes through expense_report()/expense_month_only() (0583), which ask reports.expenses themselves, because bills
-- and bill_lines read only for bills.all at edit (0526) and would show zero rather than refuse.
-- Subjects and the card each asks (read): expenses -> reports.expenses; residents -> resident.record; clinic_visits -> medical.visits.
-- Down: drop function public.explorer_rows(text,text,text,text,text,jsonb,date,date,int,int), public.explorer_totals(text,text,text,text,jsonb,date,date),
--   public.explorer_rowset(text,text,text,text,jsonb,date,date), public.explorer_row_ok(text,text,text,jsonb), public.explorer_base(text,text,date,date);
--   drop table public.saved_dashboard_views;

create or replace function public.explorer_base(p_subject text, p_metric text, p_from date, p_to date)
returns table (row_id uuid, link_id uuid, d date, a text, b text, c text, val numeric, label text)
language plpgsql stable security invoker set search_path = public, pg_temp
as $$
begin
  if p_subject = 'expenses' then
    if not coalesce((select has_permission('reports.expenses', 'read')), false) then
      raise exception 'reports.expenses is needed to explore expenses' using errcode = '42501';
    end if;
    if p_metric not in ('total', 'count', 'vat') then raise exception 'unknown metric % for expenses', p_metric using errcode = '22023'; end if;
    return query
      select e.row_id, e.bill_id, e.bill_date, coalesce(e.kind_label, '(no kind)'), coalesce(e.parent_label, e.kind_label, '(no kind)'),
             coalesce(e.supplier_name, '(no supplier)'),
             case p_metric when 'total' then e.amount when 'vat' then coalesce(e.vat_amount, 0) else 1::numeric end,
             coalesce(e.note, e.kind_label, 'expense')
        from public.expense_report(p_from, p_to) e;
  elsif p_subject = 'residents' then
    if not coalesce((select has_permission('resident.record', 'read')), false) then
      raise exception 'resident.record is needed to explore residents' using errcode = '42501';
    end if;
    if p_metric = 'arrivals' then
      return query
        select r.id, r.id, r.intake_date, coalesce(r.species, 'unknown'), coalesce(r.sex, 'unknown'), coalesce(r.size::text, 'unknown'), 1::numeric, r.name
          from public.residents r where r.intake_date >= p_from and r.intake_date <= p_to;
    elsif p_metric in ('adoptions', 'deaths') then
      return query
        select ph.id, r.id, (ph.start_date at time zone 'Asia/Bangkok')::date, coalesce(r.species, 'unknown'), coalesce(r.sex, 'unknown'), coalesce(r.size::text, 'unknown'), 1::numeric, r.name
          from public.placement_history ph join public.residents r on r.id = ph.resident_id
         where ph.placement_type::text = case p_metric when 'adoptions' then 'Adopt' else 'Deceased' end
           and (ph.start_date at time zone 'Asia/Bangkok')::date >= p_from and (ph.start_date at time zone 'Asia/Bangkok')::date <= p_to;
    else
      raise exception 'unknown metric % for residents', p_metric using errcode = '22023';
    end if;
  elsif p_subject = 'clinic_visits' then
    if not coalesce((select has_permission('medical.visits', 'read')), false) then
      raise exception 'medical.visits is needed to explore clinic visits' using errcode = '42501';
    end if;
    if p_metric <> 'visits' then raise exception 'unknown metric % for clinic_visits', p_metric using errcode = '22023'; end if;
    return query
      select v.id, v.resident_id, (v.appointment_date at time zone 'Asia/Bangkok')::date, v.status::text, coalesce(nullif(v.doctor_name, ''), '(none)'),
             coalesce(r.species, 'unknown'), 1::numeric, coalesce(r.name || ' - ', '') || coalesce(v.reason, 'visit')
        from public.clinic_visits v left join public.residents r on r.id = v.resident_id
       where v.archived_at is null
         and (v.appointment_date at time zone 'Asia/Bangkok')::date >= p_from and (v.appointment_date at time zone 'Asia/Bangkok')::date <= p_to;
  else
    raise exception 'unknown subject %', p_subject using errcode = '22023';
  end if;
end $$;

-- One row against the validated filters: [{col:'a'|'b'|'c', op:'eq'|'neq'|'in', vals:[text...]}]. All must pass.
create or replace function public.explorer_row_ok(p_a text, p_b text, p_c text, p_fl jsonb)
returns boolean language sql immutable set search_path = public, pg_temp
as $$
  select not exists (
    select 1 from jsonb_to_recordset(p_fl) as f(col text, op text, vals jsonb)
     where not (
       case f.op
         when 'eq'  then (case f.col when 'a' then p_a when 'b' then p_b else p_c end) = f.vals ->> 0
         when 'neq' then (case f.col when 'a' then p_a when 'b' then p_b else p_c end) <> f.vals ->> 0
         else (case f.col when 'a' then p_a when 'b' then p_b else p_c end) in (select jsonb_array_elements_text(f.vals))
       end))
$$;

create or replace function public.explorer_rowset(p_subject text, p_metric text, p_dimension text, p_grain text, p_filters jsonb, p_from date, p_to date)
returns table (row_id uuid, link_id uuid, d date, a text, b text, c text, val numeric, label text, bucket text)
language plpgsql stable security invoker set search_path = public, pg_temp
as $$
declare
  v_dimcol text; v_fl jsonb := '[]'::jsonb; f jsonb; v_col text; v_op text;
begin
  if p_subject not in ('expenses', 'residents', 'clinic_visits') then raise exception 'unknown subject %', p_subject using errcode = '22023'; end if;
  if p_from is null or p_to is null or p_from > p_to then raise exception 'a date range is needed, from not after to' using errcode = '22023'; end if;
  if p_grain not in ('day', 'week', 'month', 'year') then raise exception 'unknown time grain %', p_grain using errcode = '22023'; end if;
  -- the approved groupings: the same three names for each subject, mapped to the common columns
  v_dimcol := case
    when p_dimension in ('none', 'time') then p_dimension
    when p_subject = 'expenses' then case p_dimension when 'kind' then 'a' when 'parent_kind' then 'b' when 'supplier' then 'c' end
    when p_subject = 'residents' then case p_dimension when 'species' then 'a' when 'sex' then 'b' when 'size' then 'c' end
    else case p_dimension when 'status' then 'a' when 'doctor' then 'b' when 'species' then 'c' end
  end;
  if v_dimcol is null then raise exception 'unknown dimension % for %', p_dimension, p_subject using errcode = '22023'; end if;
  if p_filters is null or jsonb_typeof(p_filters) <> 'array' then raise exception 'filters must be a list' using errcode = '22023'; end if;
  for f in select * from jsonb_array_elements(p_filters) loop
    if jsonb_typeof(f) <> 'object' then raise exception 'a filter must be an object' using errcode = '22023'; end if;
    v_col := case
      when p_subject = 'expenses' then case f ->> 'field' when 'kind' then 'a' when 'parent_kind' then 'b' when 'supplier' then 'c' end
      when p_subject = 'residents' then case f ->> 'field' when 'species' then 'a' when 'sex' then 'b' when 'size' then 'c' end
      else case f ->> 'field' when 'status' then 'a' when 'doctor' then 'b' when 'species' then 'c' end
    end;
    if v_col is null then raise exception 'unknown filter field % for %', f ->> 'field', p_subject using errcode = '22023'; end if;
    v_op := case f ->> 'op' when 'eq' then 'eq' when 'neq' then 'neq' when 'in' then 'in' end;
    if v_op is null then raise exception 'unknown filter operator %', f ->> 'op' using errcode = '22023'; end if;
    if v_op = 'in' and jsonb_typeof(f -> 'value') <> 'array' then raise exception 'operator in needs a list' using errcode = '22023'; end if;
    if v_op <> 'in' and jsonb_typeof(f -> 'value') <> 'string' then raise exception 'operator % needs one text value', v_op using errcode = '22023'; end if;
    v_fl := v_fl || jsonb_build_array(jsonb_build_object('col', v_col, 'op', v_op,
      'vals', case when v_op = 'in' then f -> 'value' else jsonb_build_array(f -> 'value') end));
  end loop;

  return query
    select x.row_id, x.link_id, x.d, x.a, x.b, x.c, x.val, x.label,
           case v_dimcol when 'a' then x.a when 'b' then x.b when 'c' then x.c
             when 'time' then to_char(date_trunc(p_grain, x.d::timestamp), 'YYYY-MM-DD') else 'All' end
      from public.explorer_base(p_subject, p_metric, p_from, p_to) x
     where public.explorer_row_ok(x.a, x.b, x.c, v_fl);
end $$;

-- What the total leaves out, so the page can say so. Same card as the subject (asked again here, never assumed).
create or replace function public.explorer_left_out(p_subject text, p_metric text, p_from date, p_to date)
returns jsonb language plpgsql stable security invoker set search_path = public, pg_temp
as $$
declare n int; v jsonb := '[]'::jsonb;
begin
  if p_subject = 'expenses' and coalesce((select has_permission('reports.expenses', 'read')), false) then
    select count(*) into n from public.expense_month_only(p_from, p_to);
    if n > 0 then v := v || jsonb_build_array(jsonb_build_object('reason', 'bills known only to the month, not counted by day', 'count', n)); end if;
  elsif p_subject = 'residents' and p_metric = 'arrivals' and coalesce((select has_permission('resident.record', 'read')), false) then
    select count(*) into n from public.residents r where r.intake_date is null;
    if n > 0 then v := v || jsonb_build_array(jsonb_build_object('reason', 'residents with no intake date', 'count', n)); end if;
  elsif p_subject = 'clinic_visits' and coalesce((select has_permission('medical.visits', 'read')), false) then
    select count(*) into n from public.clinic_visits c
     where c.archived_at is not null and (c.appointment_date at time zone 'Asia/Bangkok')::date between p_from and p_to;
    if n > 0 then v := v || jsonb_build_array(jsonb_build_object('reason', 'archived visits', 'count', n)); end if;
  end if;
  return v;
end $$;

create or replace function public.explorer_totals(p_subject text, p_metric text, p_dimension text default 'none', p_grain text default 'month',
                                                  p_filters jsonb default '[]'::jsonb, p_from date default null, p_to date default null)
returns jsonb language plpgsql stable security invoker set search_path = public, pg_temp
as $$
declare v_b jsonb; v_total numeric; v_n bigint;
begin
  select coalesce(jsonb_agg(jsonb_build_object('bucket', g.bucket, 'value', g.v, 'count', g.n) order by g.bucket), '[]'::jsonb),
         coalesce(sum(g.v), 0), coalesce(sum(g.n), 0)
    into v_b, v_total, v_n
    from (select r.bucket, sum(r.val) as v, count(*) as n
            from public.explorer_rowset(p_subject, p_metric, p_dimension, p_grain, p_filters, p_from, p_to) r group by r.bucket) g;
  return jsonb_build_object('subject', p_subject, 'metric', p_metric, 'dimension', p_dimension, 'grain', p_grain,
                            'from', p_from, 'to', p_to, 'buckets', v_b, 'total', v_total, 'row_count', v_n,
                            'left_out', public.explorer_left_out(p_subject, p_metric, p_from, p_to));
end $$;

create or replace function public.explorer_rows(p_subject text, p_metric text, p_dimension text, p_grain text, p_bucket text, p_filters jsonb,
                                                p_from date, p_to date, p_limit int default 50, p_offset int default 0)
returns jsonb language plpgsql stable security invoker set search_path = public, pg_temp
as $$
declare v_rows jsonb; v_n bigint; v_lim int := least(greatest(coalesce(p_limit, 50), 1), 200); v_off int := greatest(coalesce(p_offset, 0), 0);
begin
  select count(*) into v_n from public.explorer_rowset(p_subject, p_metric, p_dimension, p_grain, p_filters, p_from, p_to) r where r.bucket = p_bucket;
  select coalesce(jsonb_agg(jsonb_build_object('row_id', q.row_id, 'link_id', q.link_id, 'date', q.d, 'label', q.label, 'a', q.a, 'b', q.b, 'c', q.c, 'value', q.val)), '[]'::jsonb)
    into v_rows
    from (select r.* from public.explorer_rowset(p_subject, p_metric, p_dimension, p_grain, p_filters, p_from, p_to) r
           where r.bucket = p_bucket order by r.d desc, r.row_id limit v_lim offset v_off) q;
  return jsonb_build_object('total_count', v_n, 'limit', v_lim, 'offset', v_off, 'rows', v_rows);
end $$;

revoke all on function public.explorer_base(text, text, date, date) from public, anon;
revoke all on function public.explorer_row_ok(text, text, text, jsonb) from public, anon;
revoke all on function public.explorer_rowset(text, text, text, text, jsonb, date, date) from public, anon;
revoke all on function public.explorer_left_out(text, text, date, date) from public, anon;
revoke all on function public.explorer_totals(text, text, text, text, jsonb, date, date) from public, anon;
revoke all on function public.explorer_rows(text, text, text, text, text, jsonb, date, date, int, int) from public, anon;
grant execute on function public.explorer_base(text, text, date, date) to authenticated, service_role;
grant execute on function public.explorer_row_ok(text, text, text, jsonb) to authenticated, service_role;
grant execute on function public.explorer_rowset(text, text, text, text, jsonb, date, date) to authenticated, service_role;
grant execute on function public.explorer_left_out(text, text, date, date) to authenticated, service_role;
grant execute on function public.explorer_totals(text, text, text, text, jsonb, date, date) to authenticated, service_role;
grant execute on function public.explorer_rows(text, text, text, text, text, jsonb, date, date, int, int) to authenticated, service_role;

-- Saved views. definition is the t2 page's JSON: {chartType, subject, dimension, metric, time_grain, filters, from, to}.
create table if not exists public.saved_dashboard_views (
  id uuid primary key default gen_random_uuid(),
  shelter_id uuid not null default public.current_shelter_id() references public.shelters (id),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  scope text not null default 'personal' check (scope in ('personal', 'shelter')),
  name text not null check (length(btrim(name)) between 1 and 120),
  definition jsonb not null check (jsonb_typeof(definition) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists saved_dashboard_views_owner_idx on public.saved_dashboard_views (shelter_id, owner_id);
alter table public.saved_dashboard_views enable row level security;

-- Personal views: the owner's own, no card (spec adjustment b). Shelter views: readable by the shelter, writable by NOBODY until t4 adds the card.
drop policy if exists saved_dashboard_views_select on public.saved_dashboard_views;
create policy saved_dashboard_views_select on public.saved_dashboard_views for select to authenticated
  using ((scope = 'personal' and owner_id = (select auth.uid())) or scope = 'shelter');
drop policy if exists saved_dashboard_views_insert on public.saved_dashboard_views;
create policy saved_dashboard_views_insert on public.saved_dashboard_views for insert to authenticated
  with check (scope = 'personal' and owner_id = (select auth.uid()));
drop policy if exists saved_dashboard_views_update on public.saved_dashboard_views;
create policy saved_dashboard_views_update on public.saved_dashboard_views for update to authenticated
  using (scope = 'personal' and owner_id = (select auth.uid())) with check (scope = 'personal' and owner_id = (select auth.uid()));
drop policy if exists saved_dashboard_views_delete on public.saved_dashboard_views;
create policy saved_dashboard_views_delete on public.saved_dashboard_views for delete to authenticated
  using (scope = 'personal' and owner_id = (select auth.uid()));

revoke all on public.saved_dashboard_views from anon, authenticated, service_role;
grant select, insert, update, delete on public.saved_dashboard_views to authenticated;
grant all on public.saved_dashboard_views to service_role;

do $$
declare cmd text;
begin
  foreach cmd in array array['select','update','delete'] loop
    execute format('drop policy if exists %I on public.saved_dashboard_views', 'shelter_scope_' || cmd);
    execute format(
      'create policy %I on public.saved_dashboard_views as restrictive for %s to anon, authenticated using (public.is_trusted_caller() or shelter_id = public.current_shelter_id())',
      'shelter_scope_' || cmd, cmd);
  end loop;
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    drop policy if exists definer_all on public.saved_dashboard_views;
    create policy definer_all on public.saved_dashboard_views for all to rls_definer using (true) with check (true);
  end if;
end $$;
