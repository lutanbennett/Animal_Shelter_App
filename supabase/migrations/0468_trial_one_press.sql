-- consumer: src/app/platform/actions.ts, src/app/platform/ProductAdminPanel.tsx, scripts/trial-sample.mjs
--
-- #sndbt: ONE press makes a whole trial shelter (Lutan, 2026-12-02: "creates the name with the next number, seeds the data, and
-- creates the website, then all the administrator has to do is add contact details"). The press asks for NOTHING.
--
--   trial_seed_sample_core(shelter, content, skip)   writes the standard SAMPLE set and records every row in trial_sample_rows. THE ONE
--                                                    PROCEDURE: scripts/trial-sample.mjs calls it too. The CONTENT is one definition,
--                                                    scripts/lib/trial-sample-content.mjs, passed in as jsonb by whichever caller; nothing
--                                                    here holds the animals, so there is no second copy of the sample set.
--   product_admin_make_trial(content, skip)          trial_make_sandpit() (0453: next free trial-<n>, counting archived shelters) + the
--                                                    sample set + a trial-<n>.<domain> address marked to attach, in ONE transaction.
--
-- The address uses the domain of the newest existing trial address (as convert does); with none, the shelter is made without one and
-- the console says so. Gate: product administrator at aal2, as the other presses. Additive and re-runnable.
-- TO UNDO: drop function public.product_admin_make_trial(jsonb, text[]); drop function public.trial_seed_sample_core(uuid, jsonb, text[]);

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
    insert into public.clinic_visits (resident_id, appointment_date, reason, status, cost, shelter_id)
      values ((v_res->>(v->>0))::uuid, (current_date + (v->>1)::int)::timestamptz + interval '10 hours', v->>2, (v->>3)::public.appointment_status,
        case when jsonb_typeof(v->4) = 'number' then (v->>4)::numeric end, p_shelter);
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

create or replace function public.product_admin_make_trial(p_content jsonb, p_skip text[])
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare v_id uuid; v_domain text; v_key text;
begin
  if not public.is_product_admin() then raise exception 'product admin only' using errcode = '42501'; end if;
  if (select auth.jwt() ->> 'aal') is distinct from 'aal2' then raise exception 'second step (aal2) required' using errcode = '42501'; end if;
  -- the domain of the newest trial address, read before the new shelter exists
  select substring(h from '^trial-[a-z0-9-]+\.(.+)$') into v_domain
    from public.product_admin_shelters() s, unnest(s.hosts) h where h ~ '^trial-[a-z0-9-]+\.' order by s.key desc limit 1;
  v_id := public.trial_make_sandpit();
  perform public.trial_seed_sample_core(v_id, p_content, p_skip);
  if v_domain is not null then
    select key into v_key from public.shelters where id = v_id;
    perform public.product_admin_map_host(v_id, v_key || '.' || v_domain);
    perform public.product_admin_set_host_attach(v_id, v_key || '.' || v_domain, true);
  end if;
  return v_id;
end;
$$;

-- trial_seed_sample_core is deliberately NOT given to rls_definer: trial_sample_rows holds no policy (nobody reads or writes it
-- through RLS), so it is written only by an owner that bypasses RLS, which is what the operator script always was.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.product_admin_make_trial(jsonb, text[]) owner to rls_definer;
    grant execute on function public.trial_seed_sample_core(uuid, jsonb, text[]) to rls_definer;
  end if;
end $$;
revoke all on function public.product_admin_make_trial(jsonb, text[]) from public, anon;
grant execute on function public.product_admin_make_trial(jsonb, text[]) to authenticated, service_role;
