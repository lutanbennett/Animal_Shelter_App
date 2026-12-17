-- consumer: src/app/management/expenses/page.tsx, src/app/management/expenses/export/route.ts
-- #bdsln t17. expense_report reads money only from bills and bill_lines. It stops reading stock_deliveries.amount,
-- stock_receipts.cost and clinic_visits.cost: no screen writes them, and the bill lines are the money. The columns are NOT dropped
-- here (a later task). Count what they held first: scripts/count-old-money-columns.mjs.
-- Same signature, columns and card check as 0551, so nothing that calls it changes. expense_month_only and expense_less_precise
-- already read only bills. Also: the trial sample's costed visits get sample bills. Re-runnable. String literals carry no semicolon and no double dash.

create or replace function public.expense_report(p_from date, p_to date)
  returns table (
    source text, row_id uuid, bill_date date, kind_id uuid, kind_label text, parent_label text, amount numeric,
    covers_month date, note text, receipt_file_id text, receipt_count integer,
    bill_id uuid, supplier_id uuid, supplier_name text, vat_amount numeric, payment_slip_count integer
  )
  language plpgsql stable security definer set search_path = public
as $$
begin
  if not coalesce((select has_permission('reports.expenses', 'read')), false) then
    raise exception 'reports.expenses is needed to read the expense report' using errcode = '42501';
  end if;

  return query
  with rows as (
    select l.id as rid, b.bill_date as d, l.kind_id as k, l.amount as amt, l.covers_month as cm, coalesce(l.description, b.note) as nt,
           b.id as bid, b.supplier_id as sid,
           coalesce(l.vat_amount, case when (select count(*) from bill_lines n where n.bill_id = b.id) = 1 then b.vat_amount end) as vat
      from bill_lines l join bills b on b.id = l.bill_id
     where b.voided_at is null
  ),
  own as (
    -- Every receipt filed on a bill, read once. Compared as the enum, so the owner index can serve it.
    select a.owner_id as oid, count(*) filter (where a.purpose = 'bill')::int as n,
           count(*) filter (where a.purpose = 'payment_slip')::int as slips,
           (array_agg(a.drive_file_id order by a.uploaded_at, a.id) filter (where a.purpose = 'bill'))[1] as fid
      from attachments a
     where a.owner_type = 'bill'
     group by a.owner_id
  ),
  visit_invoice as (
    -- #bphfl t1: the invoices on the clinic visits a bill's lines name, each counted once however many lines name it.
    select vi.bill_id as bid, count(*)::int as n, (array_agg(vi.drive_file_id order by vi.uploaded_at, vi.aid))[1] as fid
      from (select distinct bl.bill_id, a.id as aid, a.drive_file_id, a.uploaded_at
              from bill_lines bl
              join attachments a on a.owner_type = 'clinic_visit' and a.owner_id = bl.clinic_visit_id and a.purpose = 'bill'
             where bl.clinic_visit_id is not null) vi
     group by vi.bill_id
  )
  select 'bill'::text, x.rid, x.d, x.k, bk.label, pk.label, x.amt, x.cm, x.nt,
         coalesce(o.fid, v.fid), coalesce(o.n, v.n, 0),
         x.bid, x.sid, sp.name, x.vat, coalesce(o.slips, 0)
    from rows x
    left join own o on o.oid = x.bid
    left join visit_invoice v on v.bid = x.bid
    left join bill_kinds bk on bk.id = x.k
    left join bill_kinds pk on pk.id = bk.parent_id
    left join suppliers sp on sp.id = x.sid
   where x.amt is not null and x.k is not null
     and x.d >= p_from and x.d <= p_to
   order by x.d desc, x.rid;
end;
$$;

revoke all on function public.expense_report(date, date) from public, anon;
grant execute on function public.expense_report(date, date) to authenticated, service_role;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.expense_report(date, date) owner to rls_definer;
  end if;
end $$;

-- One sample bill, with one vet appointment line naming the visit, for a sample visit that has a typed cost and no bill line yet.
-- Returns the new bill's id, or null when there is nothing to do. The caller has set the x-shelter-id header. Not callable by a login.
create or replace function public.trial_sample_visit_bill(p_visit uuid)
  returns uuid
  language plpgsql
  set search_path = public, pg_temp
as $$
declare v record; v_kind uuid; v_bill uuid;
begin
  select id, shelter_id, resident_id, reason, cost, (appointment_date at time zone 'Asia/Bangkok')::date as d into v
    from public.clinic_visits where id = p_visit and cost is not null and archived_at is null and status <> 'cancelled';
  if not found or exists (select 1 from public.bill_lines l where l.clinic_visit_id = p_visit) then return null; end if;
  select id into v_kind from public.bill_kinds where shelter_id = v.shelter_id and key = 'vet_appointment';
  if v_kind is null then
    insert into public.bill_kinds (key, label, sort, vat_rule, shelter_id) values ('vet_appointment', 'Vet appointment', 10, 'vat', v.shelter_id)
      on conflict (shelter_id, key) do nothing;
    select id into v_kind from public.bill_kinds where shelter_id = v.shelter_id and key = 'vet_appointment';
  end if;
  insert into public.bills (shelter_id, bill_date, amount, note) values (v.shelter_id, v.d, v.cost, 'Sample vet bill') returning id into v_bill;
  insert into public.bill_lines (shelter_id, bill_id, kind_id, description, amount, resident_id, clinic_visit_id)
    values (v.shelter_id, v_bill, v_kind, v.reason, v.cost, v.resident_id, v.id);
  return v_bill;
end;
$$;
revoke all on function public.trial_sample_visit_bill(uuid) from public, anon, authenticated;

create or replace function public.trial_seed_sample_core(p_shelter uuid, p_content jsonb, p_skip text[])
returns table (t text, n int)
language plpgsql
security definer
-- public, not '': the sample rows fire the tables' own triggers (place_sort_order_last and others), which name tables unqualified and
-- run on the caller's path. Every name in this body is schema-qualified anyway.
set search_path = public, pg_temp
as $$
declare
  v_hdr text; v_zone uuid := gen_random_uuid(); v_encl jsonb := '{}'; v_res jsonb := '{}'; v_con jsonb := '{}';
  e jsonb; r jsonb; c jsonb; w jsonb; v jsonb; d jsonb; tb record; v_cols text; v_visit uuid;
begin
  -- A product administrator at aal2, or a trusted caller (the operator script through the Management API).
  if not public.is_trusted_caller() then
    if not public.is_product_admin() then raise exception 'product admin only' using errcode = '42501'; end if;
    if (select auth.jwt() ->> 'aal') is distinct from 'aal2' then raise exception 'second step (aal2) required' using errcode = '42501'; end if;
  end if;
  if not exists (select 1 from public.shelters where id = p_shelter and is_trial) then raise exception 'not a trial shelter' using errcode = '22023'; end if;
  if exists (select 1 from public.trial_sample_rows where shelter_id = p_shelter) then raise exception 'this shelter already has sample rows recorded' using errcode = '22023'; end if;

  v_hdr := current_setting('request.headers', true);
  perform set_config('request.headers', json_build_object('x-shelter-id', p_shelter::text)::text, true);

  insert into public.zones (id, name, name_th, shelter_id) values (v_zone, p_content->'zone'->>'name', p_content->'zone'->>'name_th', p_shelter);
  for e in select * from jsonb_array_elements(p_content->'enclosures') loop
    v_encl := v_encl || jsonb_build_object(e->>'ref', gen_random_uuid());
    insert into public.enclosures (id, name, zone_id, capacity, shelter_id)
      values ((v_encl->>(e->>'ref'))::uuid, e->>'name', v_zone, (e->>'capacity')::int, p_shelter);
  end loop;
  for r in select * from jsonb_array_elements(p_content->'residents') loop
    v_res := v_res || jsonb_build_object(r->>'ref', gen_random_uuid());
    insert into public.residents (id, name, species, breed, sex, estimated_age_years, age_estimated_on, intake_date, bio, hook_line, ideal_home,
        size, energy_level, good_with_dogs, good_with_cats, good_with_children, colour, is_desexed, ready_for_adoption, shelter_id)
      values ((v_res->>(r->>'ref'))::uuid, r->>'name', r->>'species', r->>'breed', r->>'sex', (r->>'age')::numeric, current_date,
        current_date - (r->>'days')::int, r->>'bio', r->>'hook', r->>'home', (r->>'size')::public.resident_size, (r->>'energy')::public.energy_level, (r->>'dogs')::public.compatibility,
        (r->>'cats')::public.compatibility, (r->>'kids')::public.compatibility,
        r->>'colour', (r->>'desexed')::boolean, (r->>'ready')::boolean, p_shelter);
    insert into public.placement_history (resident_id, placement_type, start_date, zone_id, enclosure_id, shelter_id)
      values ((v_res->>(r->>'ref'))::uuid, 'Intake'::public.placement_type, (current_date - (r->>'days')::int)::timestamptz, v_zone, (v_encl->>(r->>'encl'))::uuid, p_shelter);
    for w in select * from jsonb_array_elements(r->'weights') loop
      insert into public.weight (resident_id, date, weight_kg, shelter_id)
        values ((v_res->>(r->>'ref'))::uuid, current_date - (w->>0)::int, (w->>1)::numeric, p_shelter);
    end loop;
  end loop;
  for c in select * from jsonb_array_elements(p_content->'contacts') loop
    v_con := v_con || jsonb_build_object(c->>'ref', gen_random_uuid());
    insert into public.contacts (id, name, type, phone, notes, shelter_id)
      values ((v_con->>(c->>'ref'))::uuid, c->>'name', (c->>'type')::public.contact_type, c->>'phone', c->>'notes', p_shelter);
  end loop;
  for v in select * from jsonb_array_elements(p_content->'visits') loop
    insert into public.clinic_visits (resident_id, appointment_date, reason, status, cost, on_site, shelter_id)
      values ((v_res->>(v->>0))::uuid, (current_date + (v->>1)::int)::timestamptz + interval '10 hours', v->>2, (v->>3)::public.appointment_status,
        case when jsonb_typeof(v->4) = 'number' then (v->>4)::numeric end, true, p_shelter)
      returning id into v_visit;
    -- #bdsln t17: the expense report reads bills only, so a costed visit gets its sample bill. Recorded by the loop below.
    if jsonb_typeof(v->4) = 'number' then
      perform public.trial_sample_visit_bill(v_visit);
    end if;
  end loop;
  for d in select * from jsonb_array_elements(p_content->'donations') loop
    insert into public.donations (received_on, donor_name, method, note, designation, designation_resident_id, contact_id, shelter_id)
      values (current_date - (d->>0)::int, d->>1, d->>2, d->>3, d->>4,
        case when jsonb_typeof(d->5) = 'string' then (v_res->>(d->>5))::uuid end,
        case when d->>1 = 'Sample Pet Supplies' then (v_con->>'vendor')::uuid end, p_shelter);
  end loop;

  -- Record every content row now in this shelter (a new sandpit held none): every scoped table with a primary key that is not on
  -- the keep side of the line (p_skip = KEEP_TABLES + NEVER_WIPED, passed by the caller from scripts/lib).
  for tb in
    select c.oid, c.relname::text rel from pg_class c
      join pg_attribute s on s.attrelid = c.oid and s.attname = 'shelter_id' and not s.attisdropped
     where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and c.relname::text <> all (coalesce(p_skip, '{}'))
  loop
    select string_agg(format('x.%I', a.attname), ', ' order by k.ord) into v_cols
      from pg_index i cross join unnest(i.indkey) with ordinality as k(attnum, ord)
      join pg_attribute a on a.attrelid = tb.oid and a.attnum = k.attnum where i.indrelid = tb.oid and i.indisprimary;
    if v_cols is null then continue; end if;
    execute format('insert into public.trial_sample_rows (shelter_id, table_name, row_id) select %L, %L, (row(%s))::text from public.%I x where x.shelter_id = %L',
      p_shelter, tb.rel, v_cols, tb.rel, p_shelter);
  end loop;
  -- the physical sample rows (zone, enclosures) are on the keep side but are sample: registered by id
  insert into public.trial_sample_rows (shelter_id, table_name, row_id) values (p_shelter, 'zones', '(' || v_zone || ')');
  insert into public.trial_sample_rows (shelter_id, table_name, row_id)
    select p_shelter, 'enclosures', '(' || x.value || ')' from jsonb_each_text(v_encl) x;

  perform set_config('request.headers', coalesce(v_hdr, ''), true);
  return query select s.table_name::text, count(*)::int from public.trial_sample_rows s where s.shelter_id = p_shelter group by 1 order by 1;
end;
$$;
revoke all on function public.trial_seed_sample_core(uuid, jsonb, text[]) from public, anon, authenticated;

-- Existing trial shelters: their recorded SAMPLE visits get the same bill, so the sample stays whole (Lutan, 2026-12-17). Only
-- visits listed in trial_sample_rows, never lanna. A visit that already has a bill line is skipped, so a re-run adds nothing.
do $$
declare r record; v_bill uuid; v_hdr text; v_n integer := 0;
begin
  v_hdr := current_setting('request.headers', true);
  for r in
    select v.id, v.shelter_id from public.trial_sample_rows s
      join public.shelters sh on sh.id = s.shelter_id and sh.is_trial and sh.key <> 'lanna'
      join public.clinic_visits v on v.shelter_id = s.shelter_id and '(' || v.id || ')' = s.row_id
     where s.table_name = 'clinic_visits'
  loop
    perform set_config('request.headers', json_build_object('x-shelter-id', r.shelter_id::text)::text, true);
    v_bill := public.trial_sample_visit_bill(r.id);
    if v_bill is null then continue; end if;
    insert into public.trial_sample_rows (shelter_id, table_name, row_id) values (r.shelter_id, 'bills', '(' || v_bill || ')');
    insert into public.trial_sample_rows (shelter_id, table_name, row_id)
      select r.shelter_id, 'bill_lines', '(' || l.id || ')' from public.bill_lines l where l.bill_id = v_bill;
    v_n := v_n + 1;
  end loop;
  perform set_config('request.headers', coalesce(v_hdr, ''), true);
  raise notice 'gave % sample visits a bill', v_n;
end $$;

notify pgrst, 'reload schema';
