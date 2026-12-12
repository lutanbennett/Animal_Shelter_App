-- consumer: src/app/clinic-visits/new/actions.ts, src/app/clinic-visits/[id]/edit/actions.ts
-- SCHEMA half of backlog item #cvopt: a clinic visit may have no clinic, and says whether it was done at the shelter.
-- Decision file: docs/decisions/2026-12-12-clinic-visit-on-site-schema.md.
--
-- The clinic answers WHO gave the care; on_site answers WHERE. Independent. Blank clinic AND unticked is refused:
-- the constraint, not only the forms, so an importer or a script cannot write it either.
--
-- schedule_bulk_appointments gains p_on_site: without it a booking with no clinic could only be inserted as
-- on_site = false, which the constraint refuses. It defaults to false, so a caller that does not send it is unchanged.
-- A parameter cannot be added in place without leaving an ambiguous overload, so the function is dropped and made again
-- (body otherwise as 0172; security invoker, so row security still decides who may book). Re-runnable.

alter table public.clinic_visits add column if not exists on_site boolean not null default false;

comment on column public.clinic_visits.on_site is
  'True = the care was given at the shelter. Independent of clinic_id (who gave it). No clinic + true is complete volunteer work, not missing data. No clinic + false is not allowed (clinic_visits_clinic_or_on_site).';

-- The one writer of clinic-less visits found: the trial shelter's invented sample set. Its existing rows (by the registry,
-- never by name) are marked done at the shelter; the seeder below writes new ones that way. Nothing else is back-filled:
-- any other visit with neither makes this file fail and keep nothing, and a person decides what that visit was.
-- A trial user may have marked a sample animal deceased, which locks its visits (0026): lifted for this one statement.
select set_config('app.deceased_lock_bypass', 'on', true);
update public.clinic_visits v set on_site = true
  from public.trial_sample_rows s
 where v.clinic_id is null and not v.on_site
   and s.table_name = 'clinic_visits' and s.shelter_id = v.shelter_id and s.row_id = '(' || v.id::text || ')';
select set_config('app.deceased_lock_bypass', '', true);

alter table public.clinic_visits drop constraint if exists clinic_visits_clinic_or_on_site;
alter table public.clinic_visits
  add constraint clinic_visits_clinic_or_on_site check (clinic_id is not null or on_site);

drop function if exists public.schedule_bulk_appointments(uuid[], uuid, timestamptz, text, text, appointment_status, text);
drop function if exists public.schedule_bulk_appointments(uuid[], uuid, timestamptz, text, text, appointment_status, text, boolean);
create function public.schedule_bulk_appointments(
  p_resident_ids uuid[],
  p_clinic_id uuid,
  p_appointment_date timestamptz,
  p_reason text default null,
  p_notes text default null,
  p_status appointment_status default 'scheduled',
  p_doctor_name text default null,
  p_on_site boolean default false
)
  returns setof clinic_visits
  language plpgsql
as $$
declare
  v_bulk_id uuid;
begin
  insert into bulk_appointments (clinic_id, appointment_date, reason, created_by)
  values (p_clinic_id, p_appointment_date, p_reason, auth.uid())
  returning id into v_bulk_id;

  return query
    insert into clinic_visits (
      resident_id, clinic_id, appointment_date, reason, notes, status,
      bulk_appointment_id, created_by, doctor_name, on_site
    )
    select
      resident_id, p_clinic_id, p_appointment_date, p_reason, p_notes, p_status,
      v_bulk_id, auth.uid(), p_doctor_name, coalesce(p_on_site, false)
    from unnest(p_resident_ids) as resident_id
    returning *;
end;
$$;
revoke all on function public.schedule_bulk_appointments(uuid[], uuid, timestamptz, text, text, appointment_status, text, boolean) from public, anon;
grant execute on function public.schedule_bulk_appointments(uuid[], uuid, timestamptz, text, text, appointment_status, text, boolean) to authenticated, service_role;

-- trial_seed_sample_core as 0468, with on_site = true on the sample visits (they name no clinic).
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
  e jsonb; r jsonb; c jsonb; w jsonb; v jsonb; d jsonb; tb record; v_cols text;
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
        case when jsonb_typeof(v->4) = 'number' then (v->>4)::numeric end, true, p_shelter);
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
