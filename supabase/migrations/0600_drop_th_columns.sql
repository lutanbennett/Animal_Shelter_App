-- consumer: src/lib/bills/form-options.ts, src/lib/bills/vet-costs.ts, src/app/admin/website/actions.ts
-- #mulng t5: drop the `_th` columns. Every reader had moved onto `labels` (0506, 0512, #2239-#2244, #2639); this file moves the last ones
-- (bill_visit_picker, my_permissions, text_review_queue, text_approval_stamp, trial_seed_sample_core, the views), removes the two-way
-- sync trigger that kept a column equal to its labels entry, then drops the columns. label_drafts.text_th stays: it is the draft's own text, not a pair.
-- Generated from the live definitions on dev, one select item removed per _th column; nothing else in a view body changed.

-- 1. bill_visit_picker(): the clinic's names come back as the supplier_clinic_details.labels object, not name_th.
drop function if exists public.bill_visit_picker();
create function public.bill_visit_picker()
 returns table(id uuid, resident_id uuid, appointment_date timestamp with time zone, clinic_name text, clinic_labels jsonb)
 language sql stable security definer
 set search_path to 'public'
as $function$
  select v.id, v.resident_id, v.appointment_date, s.name, d.labels
    from clinic_visits v
    left join suppliers s on s.id = v.clinic_id
    left join supplier_clinic_details d on d.supplier_id = v.clinic_id
   where (select has_permission('bills.all')) and v.shelter_id = current_shelter_id()
     and v.archived_at is null and v.status <> 'cancelled'
   order by v.appointment_date desc, v.id
$function$;
alter function public.bill_visit_picker() owner to rls_definer;
revoke all on function public.bill_visit_picker() from public, anon;
grant execute on function public.bill_visit_picker() to authenticated, service_role, rls_definer;

-- 2. The two-way sync is no longer needed: labels is the only copy.
drop trigger if exists aa_labels_sync on public.blood_test_types;
drop trigger if exists aa_labels_sync on public.diet_types;
drop trigger if exists aa_labels_sync on public.diets;
drop trigger if exists aa_labels_sync on public.enclosures;
drop trigger if exists aa_labels_sync on public.features;
drop trigger if exists aa_labels_sync on public.fixed_outgoings;
drop trigger if exists aa_labels_sync on public.frequency;
drop trigger if exists aa_labels_sync on public.immunization_types;
drop trigger if exists aa_labels_sync on public.impact_baselines;
drop trigger if exists aa_labels_sync on public.item_unit_conversions;
drop trigger if exists aa_labels_sync on public.map_rooms;
drop trigger if exists aa_labels_sync on public.medication;
drop trigger if exists aa_labels_sync on public.memes;
drop trigger if exists aa_labels_sync on public.procedure_types;
drop trigger if exists aa_labels_sync on public.project_folders;
drop trigger if exists aa_labels_sync on public.residents;
drop trigger if exists aa_labels_sync on public.role_groups;
drop trigger if exists aa_labels_sync on public.roles;
drop trigger if exists aa_labels_sync on public.rounds;
drop trigger if exists aa_labels_sync on public.site_content;
drop trigger if exists aa_labels_sync on public.site_content_photos;
drop trigger if exists aa_labels_sync on public.supplier_clinic_details;
drop trigger if exists aa_labels_sync on public.units;
drop trigger if exists aa_labels_sync on public.zones;

-- 3. Functions that read a column.
CREATE OR REPLACE FUNCTION public.my_permissions()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with mine as (
    select r.*, ur.is_main, ur.created_at as held_since
      from public.user_roles ur
      join public.roles r on r.id = ur.role_id
     where ur.user_id = (select auth.uid())
       and ur.archived_at is null
       and public.role_row_live(ur.starts_on, ur.ends_on)
  ),
  main as (select * from mine order by is_main desc, held_since limit 1),
  wide as (
    select
      bool_or(mine.is_admin) as is_admin,
      bool_or(mine.show_menu) as show_menu,
      jsonb_agg(key order by is_main desc, held_since) as role_keys
    from mine
  )
  select jsonb_build_object(
    'role', jsonb_build_object(
      'key', m.key, 'name', m.name, 'kind', m.kind,
      'home_path', m.home_path,
      'labels', private.labels_keep(jsonb_build_object('name', m.labels -> 'name'))
    ),
    'roles', w.role_keys,
    'is_admin', w.is_admin,
    'show_menu', w.show_menu,
    'permissions', case
      when w.is_admin
        then (select coalesce(jsonb_object_agg(a.key, 2), '{}'::jsonb) from public.permission_activities a)
      else (select coalesce(jsonb_object_agg(x.activity, x.level), '{}'::jsonb)
              from (select rp.activity, max(rp.level) as level
                      from public.role_permissions rp
                     where rp.role_id in (select id from mine)
                     group by rp.activity) x)
    end
  )
  from main m, wide w;
$function$;

CREATE OR REPLACE FUNCTION public.text_approval_stamp()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_cols text[];
  v_col text;
  v_changed boolean := false;
begin
  if tg_op = 'INSERT' then
    -- the INSERT guard: naming a state at all needs text.approve (omitting the column gives NULL and passes)
    if new.text_approval is not null and auth.uid() is not null
       and not coalesce((select has_permission('text.approve')), false) then
      raise exception 'You do not have permission to approve public text';
    end if;
    new.text_approval_by := case when new.text_approval is null then null else auth.uid() end;
    new.text_approval_at := case when new.text_approval is null then null else now() end;
    return new;
  end if;

  if new.text_approval is distinct from old.text_approval then
    if new.text_approval is not null and auth.uid() is not null
       and not coalesce((select has_permission('text.approve')), false) then
      raise exception 'You do not have permission to approve public text';
    end if;
    new.text_approval_by := case when new.text_approval is null then null else auth.uid() end;
    new.text_approval_at := case when new.text_approval is null then null else now() end;
    return new;
  end if;

  v_cols := case tg_table_name
    when 'residents' then array['bio','temperament_notes','past_story_notes','hook_line','ideal_home','good_with_dogs','good_with_cats','good_with_children','energy_level','labels']
    when 'adoption_updates' then array['public_story','public_first_name']
    when 'appeals' then array['title','what_is_wrong','treatment_needed','cost_covers','outcome_note','social_links']
    when 'fundraising_events' then array['title','summary','description','location','social_links']
    when 'project_folders' then array['name','labels','summary','location']
    when 'desexing_drives' then array['title','venue','venue_address','description','price_note','eligibility_note']
    else array[]::text[]
  end;
  foreach v_col in array v_cols loop
    if to_jsonb(new) -> v_col is distinct from to_jsonb(old) -> v_col then v_changed := true; exit; end if;
  end loop;

  if v_changed and old.text_approval is not null then
    new.text_approval := null;
    new.text_approval_by := null;
    new.text_approval_at := null;
  else
    new.text_approval_by := old.text_approval_by;
    new.text_approval_at := old.text_approval_at;
  end if;
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.text_review_queue()
 RETURNS TABLE(kind text, id uuid, label text, fields jsonb, changed_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if not coalesce((select has_permission('text.approve')), false) then
    raise exception 'You do not have permission to approve public text';
  end if;
  return query
  select * from (
    select 'resident'::text, r.id, r.name::text,
           jsonb_strip_nulls(jsonb_build_object('bio', r.bio, 'temperament_notes', r.temperament_notes, 'past_story_notes', r.past_story_notes,
             'hook_line', r.hook_line, 'ideal_home', r.ideal_home, 'good_with_dogs', r.good_with_dogs, 'good_with_cats', r.good_with_cats,
             'good_with_children', r.good_with_children, 'energy_level', r.energy_level, 'breed_th', r.labels -> 'breed' ->> 'th', 'colour_th', r.labels -> 'colour' ->> 'th')),
           r.created_at
      from residents r where r.text_approval is null and r.is_public_visible
    union all
    select 'adoption_update', u.id, coalesce(nullif(u.public_first_name, ''), r.name)::text,
           jsonb_strip_nulls(jsonb_build_object('public_story', u.public_story, 'public_first_name', u.public_first_name)), u.created_at
      from adoption_updates u join residents r on r.id = u.resident_id where u.text_approval is null and u.share_publicly
    union all
    select 'appeal', a.id, a.title::text,
           jsonb_strip_nulls(jsonb_build_object('title', a.title, 'what_is_wrong', a.what_is_wrong, 'treatment_needed', a.treatment_needed,
             'cost_covers', a.cost_covers, 'outcome_note', a.outcome_note, 'social_links', a.social_links)), coalesce(a.updated_at, a.created_at)
      from appeals a where a.text_approval is null and a.published and a.status <> 'draft'
    union all
    select 'event', e.id, e.title::text,
           jsonb_strip_nulls(jsonb_build_object('title', e.title, 'summary', e.summary, 'description', e.description, 'location', e.location,
             'social_links', e.social_links)), coalesce(e.updated_at, e.created_at)
      from fundraising_events e where e.text_approval is null and e.published
    union all
    select 'project', f.id, f.name::text,
           jsonb_strip_nulls(jsonb_build_object('name', f.name, 'name_th', f.labels -> 'name' ->> 'th', 'summary', f.summary, 'location', f.location)),
           coalesce(f.updated_at, f.created_at)
      from project_folders f where f.text_approval is null and f.is_public
    union all
    select 'drive', d.id, d.title::text,
           jsonb_strip_nulls(jsonb_build_object('title', d.title, 'venue', d.venue, 'venue_address', d.venue_address, 'description', d.description,
             'price_note', d.price_note, 'eligibility_note', d.eligibility_note)), coalesce(d.updated_at, d.created_at)
      from desexing_drives d where d.text_approval is null and d.status in ('open', 'cancelled')
  ) q(kind, id, label, fields, changed_at)
  order by 5 desc nulls last;
end $function$;

CREATE OR REPLACE FUNCTION public.trial_seed_sample_core(p_shelter uuid, p_content jsonb, p_skip text[])
 RETURNS TABLE(t text, n integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_hdr text; v_zone uuid := gen_random_uuid(); v_encl jsonb := '{}'; v_res jsonb := '{}'; v_con jsonb := '{}';
  e jsonb; r jsonb; c jsonb; w jsonb; v jsonb; d jsonb; tb record; v_cols text; v_visit uuid; v_bill uuid; v_kind uuid; v_day date; v_cost numeric;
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

  insert into public.zones (id, name, labels, shelter_id) values (v_zone, p_content->'zone'->>'name',
    case when nullif(p_content->'zone'->>'name_th', '') is null then '{}'::jsonb else jsonb_build_object('name', jsonb_build_object('th', p_content->'zone'->>'name_th')) end, p_shelter);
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
    v_visit := gen_random_uuid();
    insert into public.clinic_visits (id, resident_id, appointment_date, reason, status, on_site, shelter_id)
      values (v_visit, (v_res->>(v->>0))::uuid, (current_date + (v->>1)::int)::timestamptz + interval '10 hours', v->>2, (v->>3)::public.appointment_status,
        true, p_shelter);
    -- A sample visit's cost is a sample bill with one vet line naming the animal and the visit (#bdsln t17).
    if jsonb_typeof(v->4) = 'number' then
      v_cost := (v->>4)::numeric; v_bill := gen_random_uuid(); v_day := current_date + (v->>1)::int;
      select k.id into v_kind from public.bill_kinds k where k.shelter_id = p_shelter and k.key in ('vet_appointment', 'unallocated')
       order by (k.key = 'vet_appointment') desc limit 1;
      insert into public.bills (id, shelter_id, no_name_on_receipt, bill_date, amount, note)
        values (v_bill, p_shelter, true, v_day, v_cost, 'Sample vet bill');
      insert into public.bill_lines (shelter_id, bill_id, position, kind_id, description, amount, resident_id, clinic_visit_id)
        values (p_shelter, v_bill, 1, v_kind, v->>2, v_cost, (v_res->>(v->>0))::uuid, v_visit);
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
$function$;

-- 4. Views: dropped (dependants first), the columns dropped, then recreated without their _th outputs.
drop view public.public_fundraising_events, public.public_projects, public.public_enclosures, public.public_resident_cards, public.vaccination_due, public.stock_medications, public.stock_diet_types, public.special_diet_list, public.resident_who_and_where, public.resident_list_view, public.public_site_content_photos, public.public_site_content, public.public_resident_profiles, public.public_impact_figures, public.project_folder_summary, public.picker_zones, public.picker_medications, public.picker_immunization_types, public.picker_enclosures, public.picker_diets, public.picker_diet_types, public.medication_list_residents, public.medication_list_medications, public.immunization_next_due;

-- 5. The columns.
alter table public.blood_test_types drop column if exists name_th;
alter table public.diet_types drop column if exists name_th;
alter table public.diets drop column if exists name_th;
alter table public.enclosures drop column if exists name_th;
alter table public.features drop column if exists name_th;
alter table public.fixed_outgoings drop column if exists label_th;
alter table public.frequency drop column if exists label_th;
alter table public.immunization_types drop column if exists name_th;
alter table public.impact_baselines drop column if exists label_th;
alter table public.item_unit_conversions drop column if exists unit_th;
alter table public.map_rooms drop column if exists name_th;
alter table public.medication drop column if exists name_th;
alter table public.memes drop column if exists caption_th;
alter table public.procedure_types drop column if exists name_th;
alter table public.project_folders drop column if exists name_th;
alter table public.residents drop column if exists breed_th, drop column if exists colour_th;
alter table public.role_groups drop column if exists name_th;
alter table public.roles drop column if exists name_th;
alter table public.rounds drop column if exists name_th;
alter table public.site_content drop column if exists about_photo_alt_th, drop column if exists contact_address_th, drop column if exists donate_photo_alt_th, drop column if exists footer_name_th, drop column if exists foster_photo_alt_th, drop column if exists hero_alt_th, drop column if exists hero_eyebrow_th, drop column if exists hero_heading_th, drop column if exists hero_place_th, drop column if exists meta_title_th, drop column if exists registration_text_th, drop column if exists share_description_th, drop column if exists tagline_th, drop column if exists visiting_hours_th, drop column if exists volunteer_photo_alt_th;
alter table public.site_content_photos drop column if exists alt_th;
alter table public.supplier_clinic_details drop column if exists name_th;
alter table public.units drop column if exists name_th;
alter table public.zones drop column if exists name_th;

-- 6. The trigger function nothing calls any more.
drop function if exists private.sync_labels_th();

-- 7. Views recreated.
create view public.immunization_next_due with (security_invoker=on) as
SELECT DISTINCT ON (ir.resident_id, ir.immunization_type_id) ir.resident_id,
    ir.immunization_type_id,
    it.name AS immunization_type_name,
    it.interval_months,
    ir.date_administered AS last_administered,
        CASE
            WHEN (it.interval_months IS NOT NULL) THEN ((ir.date_administered + ((it.interval_months || ' months'::text))::interval))::date
            ELSE NULL::date
        END AS next_due_date,
    private.labels_keep(jsonb_build_object('immunization_type_name', (it.labels -> 'name'::text))) AS labels
   FROM (immunization_records ir
     JOIN immunization_types it ON ((it.id = ir.immunization_type_id)))
  WHERE (ir.archived_at IS NULL)
  ORDER BY ir.resident_id, ir.immunization_type_id, ir.date_administered DESC;
alter view public.immunization_next_due owner to postgres;
revoke all on public.immunization_next_due from public, anon, authenticated, service_role;
grant select, maintain on public.immunization_next_due to authenticated;
grant insert, select, update, delete, truncate, references, trigger, maintain on public.immunization_next_due to service_role;
grant insert, select, update, delete on public.immunization_next_due to rls_definer;

create view public.medication_list_medications as
SELECT id,
    name,
    dose_unit,
    label_drive_file_id,
    private.labels_keep(jsonb_build_object('name', (labels -> 'name'::text))) AS labels
   FROM medication m
  WHERE ( SELECT has_permission('medical.prescriptions'::text, 'read'::text) AS has_permission);
alter view public.medication_list_medications owner to rls_definer;
revoke all on public.medication_list_medications from public, anon, authenticated, service_role;
grant select on public.medication_list_medications to authenticated;
grant select on public.medication_list_medications to service_role;
comment on view public.medication_list_medications is $cmt$What the medication list reads of a medicine (0136): name, unit, label photo. Rows for a login holding medical.prescriptions Read. A new medication column is private until it is added here.$cmt$;

create view public.medication_list_residents as
SELECT r.id,
    r.name,
    r.thai_name,
    r.profile_photo_drive_file_id,
    s.current_status,
    e.id AS enclosure_id,
    e.name AS enclosure_name,
    z.name AS zone_name,
    z.colour AS zone_colour,
    private.labels_keep(jsonb_build_object('enclosure_name', (e.labels -> 'name'::text), 'zone_name', (z.labels -> 'name'::text))) AS labels
   FROM (((residents r
     LEFT JOIN private.resident_current_state s ON ((s.resident_id = r.id)))
     LEFT JOIN enclosures e ON ((e.id = s.current_enclosure_id)))
     LEFT JOIN zones z ON ((z.id = e.zone_id)))
  WHERE ( SELECT has_permission('medical.prescriptions'::text, 'read'::text) AS has_permission);
alter view public.medication_list_residents owner to rls_definer;
revoke all on public.medication_list_residents from public, anon, authenticated, service_role;
grant select on public.medication_list_residents to authenticated;
grant select on public.medication_list_residents to service_role;
comment on view public.medication_list_residents is $cmt$What the medication list reads of a resident (0136): who and where, no detail. Rows for a login holding medical.prescriptions Read. A new residents column is private until it is added here.$cmt$;

create view public.picker_diet_types as
SELECT id,
    name,
    unit,
    private.labels_keep(jsonb_build_object('name', (labels -> 'name'::text))) AS labels
   FROM diet_types d
  WHERE (( SELECT has_permission('stock.diets'::text, 'read'::text) AS has_permission) OR ( SELECT has_permission('resident.register'::text) AS has_permission) OR ( SELECT has_permission('medical.diet'::text, 'read'::text) AS has_permission));
alter view public.picker_diet_types owner to rls_definer;
revoke all on public.picker_diet_types from public, anon, authenticated, service_role;
grant select on public.picker_diet_types to authenticated;
grant select on public.picker_diet_types to service_role;
comment on view public.picker_diet_types is $cmt$Ingredients as pickers show them: id, name, unit, Thai name. No price, no stock figure (0151). The per-size quantities and the standard flag moved to diet_ingredients and diets (0243).$cmt$;

create view public.picker_diets as
SELECT id,
    name,
    is_standard,
    private.labels_keep(jsonb_build_object('name', (labels -> 'name'::text))) AS labels
   FROM diets d
  WHERE (( SELECT has_permission('stock.diets'::text, 'read'::text) AS has_permission) OR ( SELECT has_permission('resident.register'::text) AS has_permission) OR ( SELECT has_permission('medical.diet'::text, 'read'::text) AS has_permission));
alter view public.picker_diets owner to rls_definer;
revoke all on public.picker_diets from public, anon, authenticated, service_role;
grant select on public.picker_diets to authenticated;
grant select on public.picker_diets to service_role;

create view public.picker_enclosures as
SELECT e.id,
    e.name,
    e.zone_id,
    e.capacity,
    e.sort_order,
    private.labels_keep(jsonb_build_object('name', (e.labels -> 'name'::text))) AS labels
   FROM (enclosures e
     JOIN zones z ON ((z.id = e.zone_id)))
  WHERE ((z.name <> 'Lifecycle'::text) AND (( SELECT has_permission('facility.enclosures'::text, 'read'::text) AS has_permission) OR ( SELECT has_permission('resident.register'::text) AS has_permission) OR ( SELECT has_permission('placement.move'::text) AS has_permission)));
alter view public.picker_enclosures owner to rls_definer;
revoke all on public.picker_enclosures from public, anon, authenticated, service_role;
grant select on public.picker_enclosures to authenticated;
grant select on public.picker_enclosures to service_role;

create view public.picker_immunization_types as
SELECT id,
    name,
    is_mandatory,
    interval_months,
    private.labels_keep(jsonb_build_object('name', (labels -> 'name'::text))) AS labels
   FROM immunization_types i
  WHERE (( SELECT has_permission('medical.immunizations'::text, 'read'::text) AS has_permission) OR ( SELECT has_permission('reference.types'::text, 'read'::text) AS has_permission));
alter view public.picker_immunization_types owner to rls_definer;
revoke all on public.picker_immunization_types from public, anon, authenticated, service_role;
grant select on public.picker_immunization_types to authenticated;
grant select on public.picker_immunization_types to service_role;
comment on view public.picker_immunization_types is $cmt$What a form that picks a vaccine reads of one (0155): id, name, mandatory flag, months between doses. No cost. Rows for a login holding medical.immunizations Read or reference.types Read. A new immunization_types column is private until it is added here.$cmt$;

create view public.picker_medications as
SELECT id,
    name,
    dose_unit,
    private.labels_keep(jsonb_build_object('name', (labels -> 'name'::text))) AS labels,
    strength_value,
    strength_unit
   FROM medication m
  WHERE (( SELECT has_permission('stock.medications'::text, 'read'::text) AS has_permission) OR ( SELECT has_permission('medical.prescriptions'::text, 'read'::text) AS has_permission));
alter view public.picker_medications owner to rls_definer;
revoke all on public.picker_medications from public, anon, authenticated, service_role;
grant select on public.picker_medications to authenticated;
grant select on public.picker_medications to service_role;
comment on view public.picker_medications is $cmt$What a form that picks a medicine reads of one (0151): id, name, unit. No cost, stock, reorder or label. Rows for a login holding stock.medications Read or medical.prescriptions Read (0291 removed the retired reference.add_while_recording). A new medication column is private until it is added here.$cmt$;

create view public.picker_zones as
SELECT id,
    name,
    sort_order,
    colour,
    private.labels_keep(jsonb_build_object('name', (labels -> 'name'::text))) AS labels
   FROM zones z
  WHERE ((name <> 'Lifecycle'::text) AND (( SELECT has_permission('facility.enclosures'::text, 'read'::text) AS has_permission) OR ( SELECT has_permission('resident.register'::text) AS has_permission) OR ( SELECT has_permission('placement.move'::text) AS has_permission)));
alter view public.picker_zones owner to rls_definer;
revoke all on public.picker_zones from public, anon, authenticated, service_role;
grant select on public.picker_zones to authenticated;
grant select on public.picker_zones to service_role;

create view public.project_folder_summary with (security_invoker=on) as
SELECT id,
    parent_folder_id,
    top_level_category,
    name,
    summary,
    project_date,
    location,
    is_public,
    cover_attachment_id,
    drive_folder_id,
    created_at,
    updated_at,
    (( SELECT count(*) AS count
           FROM project_folders c
          WHERE (c.parent_folder_id = f.id)))::integer AS child_count,
    (( SELECT count(*) AS count
           FROM attachments a
          WHERE ((a.owner_type = 'project'::attachment_owner_type) AND (a.owner_id = f.id))))::integer AS photo_count,
    COALESCE(( SELECT a.drive_file_id
           FROM attachments a
          WHERE (a.id = f.cover_attachment_id)), ( SELECT a.drive_file_id
           FROM attachments a
          WHERE ((a.owner_type = 'project'::attachment_owner_type) AND (a.owner_id = f.id))
          ORDER BY a.sort_order, a.uploaded_at DESC
         LIMIT 1)) AS thumbnail_drive_file_id,
    private.labels_keep(jsonb_build_object('name', (labels -> 'name'::text))) AS labels
   FROM project_folders f;
alter view public.project_folder_summary owner to postgres;
revoke all on public.project_folder_summary from public, anon, authenticated, service_role;
grant select, maintain on public.project_folder_summary to authenticated;
grant insert, select, update, delete, truncate, references, trigger, maintain on public.project_folder_summary to service_role;
grant insert, select, update, delete on public.project_folder_summary to rls_definer;

create view public.public_impact_figures as
SELECT b.key,
    b.label,
    b.baseline_count,
    b.baseline_date,
    l.live_count,
    (b.baseline_count + l.live_count) AS total,
    b.since_year,
    private.labels_keep(jsonb_build_object('label', (b.labels -> 'label'::text))) AS labels
   FROM (impact_baselines b
     CROSS JOIN LATERAL ( SELECT
                CASE b.key
                    WHEN 'animals_rehomed'::text THEN ( SELECT (count(*))::integer AS count
                       FROM placement_history p
                      WHERE ((p.placement_type = 'Adopt'::placement_type) AND (shelter_date(p.start_date) > b.baseline_date)))
                    WHEN 'community_dogs'::text THEN ( SELECT (COALESCE(sum(o.dog_count), (0)::bigint))::integer AS "coalesce"
                       FROM community_dog_outings o
                      WHERE (o.outing_on > b.baseline_date))
                    WHEN 'villages_sterilised'::text THEN ( SELECT (COALESCE(sum(o.sterilised_count), (0)::bigint))::integer AS "coalesce"
                       FROM community_dog_outings o
                      WHERE (o.sterilised AND (o.outing_on > b.baseline_date)))
                    ELSE 0
                END AS live_count) l)
  WHERE ((b.baseline_count IS NOT NULL) AND (b.baseline_date IS NOT NULL) AND b.show_on_website);
alter view public.public_impact_figures owner to rls_definer;
revoke all on public.public_impact_figures from public, anon, authenticated, service_role;
grant select, maintain on public.public_impact_figures to authenticated;
grant insert, select, update, delete, truncate, references, trigger, maintain on public.public_impact_figures to service_role;
grant select on public.public_impact_figures to anon;
comment on view public.public_impact_figures is $cmt$Public impact figures (0156): baseline + live count since the baseline date, computed on read. Only figures with a baseline entered and show_on_website true (0328). animals_rehomed, community_dogs and villages_sterilised are counted; any other key is baseline-only.$cmt$;

create view public.public_resident_profiles as
SELECT id,
    name,
    species,
    breed,
    sex,
    ready_for_adoption,
    bio,
    temperament_notes,
    past_story_notes,
        CASE
            WHEN ((EXISTS ( SELECT 1
               FROM attachments a
              WHERE ((a.owner_type = 'resident'::attachment_owner_type) AND (a.owner_id = r.id) AND (a.drive_file_id = r.profile_photo_drive_file_id) AND (lower(btrim(COALESCE(a.sub_folder, ''::text), ' 	
'::text)) <> 'medical'::text) AND (COALESCE(a.media_kind, 'photo'::text) = 'photo'::text) AND (COALESCE(a.file_name, ''::text) !~* '[.](mp4|mov|m4v|webm|mkv|avi|3gp|mpg|mpeg|wmv)[[:space:]]*$'::text) AND (a.approval = 'public_ok'::text)))) AND (NOT (EXISTS ( SELECT 1
               FROM attachments a
              WHERE ((a.owner_type = 'resident'::attachment_owner_type) AND (a.owner_id = r.id) AND (a.drive_file_id = r.profile_photo_drive_file_id) AND (lower(btrim(COALESCE(a.sub_folder, ''::text), ' 	
'::text)) = 'medical'::text)))))) THEN profile_photo_drive_file_id
            ELSE NULL::text
        END AS profile_photo_drive_file_id,
    estimated_age_years,
    intake_date,
    age_estimated_on,
    size,
    private.approved_translations('residents'::text, id) AS translations,
    good_with_dogs,
    good_with_cats,
    good_with_children,
    energy_level,
    colour,
    is_desexed,
    (EXISTS ( SELECT 1
           FROM immunization_records i
          WHERE ((i.resident_id = r.id) AND (i.archived_at IS NULL)))) AS is_vaccinated,
    hook_line,
    ideal_home,
    (microchip_number IS NOT NULL) AS is_microchipped,
    private.labels_keep(jsonb_build_object('breed', (labels -> 'breed'::text), 'colour', (labels -> 'colour'::text))) AS labels
   FROM residents r
  WHERE ((id IN ( SELECT on_website.resident_id
           FROM private.on_website)) AND (text_approval = 'public_ok'::text) AND (COALESCE(( SELECT s.current_status
           FROM private.resident_current_state s
          WHERE (s.resident_id = r.id)), 'Resident'::text) <> ALL (ARRAY['Deceased'::text, 'Adopted'::text])));
alter view public.public_resident_profiles owner to rls_definer;
revoke all on public.public_resident_profiles from public, anon, authenticated, service_role;
grant select, maintain on public.public_resident_profiles to authenticated;
grant insert, select, update, delete, truncate, references, trigger, maintain on public.public_resident_profiles to service_role;
grant select on public.public_resident_profiles to anon;

create view public.public_site_content as
SELECT id,
    hero_drive_file_id,
    hero_alt,
    tagline,
    contact_email,
    contact_address,
    contact_phone,
    contact_line,
    contact_map_url,
    facebook_url,
    instagram_url,
    messenger_url,
    whatsapp_number,
    x_url,
    visiting_hours,
    featured_resident_id,
    preferred_channels,
    donate_photo_drive_file_id,
    donate_photo_alt,
    foster_photo_drive_file_id,
    foster_photo_alt,
    volunteer_photo_drive_file_id,
    volunteer_photo_alt,
    about_photo_drive_file_id,
    about_photo_alt,
    registration_text,
    gift_split_year,
    gift_split_unit,
    gift_split_food,
    gift_split_vet,
    gift_split_sterilisation,
    gift_split_running,
    hidden_public_pages,
    logo_drive_file_id,
    hero_eyebrow,
    hero_place,
    hero_heading,
    footer_name,
    meta_title,
    share_description,
    colour_scheme,
    private.labels_keep(jsonb_build_object('hero_alt', (labels -> 'hero_alt'::text), 'tagline', (labels -> 'tagline'::text), 'visiting_hours', (labels -> 'visiting_hours'::text), 'donate_photo_alt', (labels -> 'donate_photo_alt'::text), 'foster_photo_alt', (labels -> 'foster_photo_alt'::text), 'volunteer_photo_alt', (labels -> 'volunteer_photo_alt'::text), 'about_photo_alt', (labels -> 'about_photo_alt'::text), 'registration_text', (labels -> 'registration_text'::text), 'contact_address', (labels -> 'contact_address'::text), 'hero_eyebrow', (labels -> 'hero_eyebrow'::text), 'hero_place', (labels -> 'hero_place'::text), 'hero_heading', (labels -> 'hero_heading'::text), 'footer_name', (labels -> 'footer_name'::text), 'meta_title', (labels -> 'meta_title'::text), 'share_description', (labels -> 'share_description'::text))) AS labels
   FROM site_content
  WHERE (( SELECT is_trusted_caller() AS is_trusted_caller) OR (shelter_id = ( SELECT current_shelter_id() AS current_shelter_id)));
alter view public.public_site_content owner to rls_definer;
revoke all on public.public_site_content from public, anon, authenticated, service_role;
grant select, maintain on public.public_site_content to authenticated;
grant insert, select, update, delete, truncate, references, trigger, maintain on public.public_site_content to service_role;
grant select on public.public_site_content to anon;

create view public.public_site_content_photos as
SELECT id,
    drive_file_id,
    alt,
    sort_order,
    private.labels_keep(jsonb_build_object('alt', (labels -> 'alt'::text))) AS labels
   FROM site_content_photos;
alter view public.public_site_content_photos owner to rls_definer;
revoke all on public.public_site_content_photos from public, anon, authenticated, service_role;
grant select, maintain on public.public_site_content_photos to authenticated;
grant insert, select, update, delete, truncate, references, trigger, maintain on public.public_site_content_photos to service_role;
grant select on public.public_site_content_photos to anon;

create view public.resident_list_view with (security_invoker=on) as
SELECT r.id AS resident_id,
    r.name,
    r.thai_name,
    r.other_names,
    r.species,
    r.breed,
    s.current_status,
    e.id AS enclosure_id,
    e.name AS enclosure_name,
    z.id AS zone_id,
    z.name AS zone_name,
    z.internal AS zone_internal,
    r.resident_code,
    z.colour AS zone_colour,
    private.labels_keep(jsonb_build_object('enclosure_name', (e.labels -> 'name'::text), 'zone_name', (z.labels -> 'name'::text))) AS labels
   FROM (((residents r
     LEFT JOIN private.resident_current_state s ON ((s.resident_id = r.id)))
     LEFT JOIN enclosures e ON ((e.id = s.current_enclosure_id)))
     LEFT JOIN zones z ON ((z.id = e.zone_id)));
alter view public.resident_list_view owner to postgres;
revoke all on public.resident_list_view from public, anon, authenticated, service_role;
grant select, maintain on public.resident_list_view to authenticated;
grant insert, select, update, delete, truncate, references, trigger, maintain on public.resident_list_view to service_role;
grant insert, select, update, delete on public.resident_list_view to rls_definer;

create view public.resident_who_and_where as
SELECT r.id,
    r.name,
    r.thai_name,
    r.resident_code,
    r.species,
    r.sex,
    r.profile_photo_drive_file_id,
    s.current_status,
    e.id AS enclosure_id,
    e.name AS enclosure_name,
    z.id AS zone_id,
    z.name AS zone_name,
    z.colour AS zone_colour,
    private.labels_keep(jsonb_build_object('enclosure_name', (e.labels -> 'name'::text), 'zone_name', (z.labels -> 'name'::text))) AS labels
   FROM (((residents r
     LEFT JOIN private.resident_current_state s ON ((s.resident_id = r.id)))
     LEFT JOIN enclosures e ON ((e.id = s.current_enclosure_id)))
     LEFT JOIN zones z ON ((z.id = e.zone_id)))
  WHERE ( SELECT private.works_with_residents() AS works_with_residents);
alter view public.resident_who_and_where owner to rls_definer;
revoke all on public.resident_who_and_where from public, anon, authenticated, service_role;
grant select on public.resident_who_and_where to authenticated;
grant select on public.resident_who_and_where to service_role;
comment on view public.resident_who_and_where is $cmt$A volunteer's whole view of a resident: who it is and where it lives (0134, §5 and §12 R1). Rows for a volunteer session only. A new residents column is private to volunteers until it is added here.$cmt$;

create view public.special_diet_list as
SELECT rd.id AS resident_diet_id,
    r.id AS resident_id,
    r.name,
    r.thai_name,
    r.profile_photo_drive_file_id,
    s.current_status,
    e.id AS enclosure_id,
    e.name AS enclosure_name,
    z.name AS zone_name,
    t.id AS diet_type_id,
    dd.name AS diet_name,
    COALESCE(NULLIF(btrim(di.serving_unit), ''::text), t.unit) AS diet_unit,
    rd.meals_per_day,
    ((di.qty_per_serving *
        CASE COALESCE(r.size, 'Medium'::resident_size)
            WHEN 'Small'::resident_size THEN dd.servings_small
            WHEN 'Large'::resident_size THEN dd.servings_large
            ELSE dd.servings_medium
        END) * COALESCE(rd.portion_factor, (1)::numeric)) AS daily_quantity,
    rd.notes,
    COALESCE(( SELECT array_agg(ro.key ORDER BY ro.sort_order) AS array_agg
           FROM (resident_diet_rounds x
             JOIN rounds ro ON ((ro.id = x.round_id)))
          WHERE (x.resident_diet_id = rd.id)), ARRAY[]::text[]) AS round_keys,
    z.colour AS zone_colour,
    dd.id AS diet_id,
    t.name AS ingredient_name,
    private.labels_keep(jsonb_build_object('enclosure_name', (e.labels -> 'name'::text), 'zone_name', (z.labels -> 'name'::text), 'diet_name', (dd.labels -> 'name'::text), 'ingredient_name', (t.labels -> 'name'::text))) AS labels
   FROM (((((((resident_diets rd
     JOIN diets dd ON ((dd.id = rd.diet_id)))
     JOIN diet_ingredients di ON ((di.diet_id = dd.id)))
     JOIN diet_types t ON ((t.id = di.diet_type_id)))
     JOIN residents r ON ((r.id = rd.resident_id)))
     LEFT JOIN private.resident_current_state s ON ((s.resident_id = r.id)))
     LEFT JOIN enclosures e ON ((e.id = s.current_enclosure_id)))
     LEFT JOIN zones z ON ((z.id = e.zone_id)))
  WHERE ((dd.is_standard = false) AND (rd.start_date <= shelter_today()) AND ((rd.end_date IS NULL) OR (rd.end_date >= shelter_today())) AND ( SELECT has_permission('medical.diet'::text, 'read'::text) AS has_permission));
alter view public.special_diet_list owner to rls_definer;
revoke all on public.special_diet_list from public, anon, authenticated, service_role;
grant select on public.special_diet_list to authenticated;
grant select on public.special_diet_list to service_role;
comment on view public.special_diet_list is $cmt$Every current diet that is not the standard one, with who and where (0140). Rows for a login holding medical.diet Read with all-resident clinical scope. No cost, stock or reorder column; a new column on diet_types or residents is private until added here. Status is not filtered: the screen drops Deceased and Adopted.$cmt$;

create view public.stock_diet_types as
SELECT id,
    name,
    unit,
    stock_on_hand,
    stock_counted_at,
    reorder_lead_days,
    safety_stock,
    sort_order,
    private.labels_keep(jsonb_build_object('name', (labels -> 'name'::text))) AS labels
   FROM diet_types d
  WHERE (( SELECT has_permission('stock.count'::text) AS has_permission) OR ( SELECT has_permission('stock.delivery'::text) AS has_permission) OR ( SELECT has_permission('stock.purchasing'::text) AS has_permission));
alter view public.stock_diet_types owner to rls_definer;
revoke all on public.stock_diet_types from public, anon, authenticated, service_role;
grant select on public.stock_diet_types to authenticated;
grant select on public.stock_diet_types to service_role;
comment on view public.stock_diet_types is $cmt$What the stock screens read of a diet type (0143): name, unit, stock, reorder. No cost, no quantities. Rows for a login holding stock.count, stock.delivery or stock.purchasing. A new diet_types column is private until it is added here.$cmt$;

create view public.stock_medications as
SELECT id,
    name,
    dose_unit,
    stock_on_hand,
    stock_counted_at,
    reorder_lead_days,
    safety_stock,
    label_drive_file_id,
    sort_order,
    private.labels_keep(jsonb_build_object('name', (labels -> 'name'::text))) AS labels
   FROM medication m
  WHERE (( SELECT has_permission('stock.count'::text) AS has_permission) OR ( SELECT has_permission('stock.delivery'::text) AS has_permission) OR ( SELECT has_permission('stock.purchasing'::text) AS has_permission));
alter view public.stock_medications owner to rls_definer;
revoke all on public.stock_medications from public, anon, authenticated, service_role;
grant select on public.stock_medications to authenticated;
grant select on public.stock_medications to service_role;
comment on view public.stock_medications is $cmt$What the stock screens (stocktake, deliveries, purchasing) read of a medicine (0143): name, unit, stock, reorder and label. No cost. Rows for a login holding stock.count, stock.delivery or stock.purchasing. A new medication column is private until it is added here.$cmt$;

create view public.vaccination_due with (security_invoker=on) as
SELECT r.id AS resident_id,
    r.name AS resident_name,
    it.id AS immunization_type_id,
    it.name AS immunization_type_name,
    it.interval_months,
    lr.last_administered,
        CASE
            WHEN ((lr.last_administered IS NOT NULL) AND (it.interval_months IS NOT NULL)) THEN ((lr.last_administered + ((it.interval_months || ' months'::text))::interval))::date
            ELSE NULL::date
        END AS next_due_date,
    (lr.last_administered IS NULL) AS never_given,
    (it.interval_months IS NOT NULL) AS has_interval,
    ((lr.last_administered IS NULL) OR ((it.interval_months IS NOT NULL) AND (((lr.last_administered + ((it.interval_months || ' months'::text))::interval))::date < shelter_today()))) AS is_overdue,
    private.labels_keep(jsonb_build_object('immunization_type_name', (it.labels -> 'name'::text))) AS labels
   FROM (((residents r
     JOIN resident_current_state s ON ((s.resident_id = r.id)))
     CROSS JOIN immunization_types it)
     LEFT JOIN LATERAL ( SELECT max(ir.date_administered) AS last_administered
           FROM immunization_records ir
          WHERE ((ir.resident_id = r.id) AND (ir.immunization_type_id = it.id) AND (ir.archived_at IS NULL))) lr ON (true))
  WHERE ((s.current_status <> ALL (ARRAY['Deceased'::text, 'Adopted'::text])) AND (it.is_mandatory OR (lr.last_administered IS NOT NULL)));
alter view public.vaccination_due owner to postgres;
revoke all on public.vaccination_due from public, anon, authenticated, service_role;
grant insert, select, update, delete on public.vaccination_due to rls_definer;
grant select on public.vaccination_due to authenticated;
grant select on public.vaccination_due to service_role;
comment on view public.vaccination_due is $cmt$One row per live resident and vaccine type that is mandatory or has been given. Never given a mandatory type = overdue. next_due_date is null where the type has no interval (has_interval false). Computed at query time.$cmt$;

create view public.public_resident_cards as
SELECT r.id,
    r.resident_code,
    r.name,
    r.thai_name,
    r.species,
    r.breed,
    r.sex,
    r.size,
    r.colour,
    r.is_desexed,
    r.estimated_age_years,
    r.age_estimated_on,
    r.intake_date,
        CASE
            WHEN (r.text_approval = 'public_ok'::text) THEN r.bio
            ELSE NULL::text
        END AS bio,
        CASE
            WHEN (r.text_approval = 'public_ok'::text) THEN r.temperament_notes
            ELSE NULL::text
        END AS temperament_notes,
        CASE
            WHEN ((EXISTS ( SELECT 1
               FROM attachments a
              WHERE ((a.owner_type = 'resident'::attachment_owner_type) AND (a.owner_id = r.id) AND (a.drive_file_id = r.profile_photo_drive_file_id) AND (lower(btrim(COALESCE(a.sub_folder, ''::text), ' 	
'::text)) <> 'medical'::text) AND (COALESCE(a.media_kind, 'photo'::text) = 'photo'::text) AND (COALESCE(a.file_name, ''::text) !~* '[.](mp4|mov|m4v|webm|mkv|avi|3gp|mpg|mpeg|wmv)[[:space:]]*$'::text) AND (a.approval = 'public_ok'::text)))) AND (NOT (EXISTS ( SELECT 1
               FROM attachments a
              WHERE ((a.owner_type = 'resident'::attachment_owner_type) AND (a.owner_id = r.id) AND (a.drive_file_id = r.profile_photo_drive_file_id) AND (lower(btrim(COALESCE(a.sub_folder, ''::text), ' 	
'::text)) = 'medical'::text)))))) THEN r.profile_photo_drive_file_id
            ELSE NULL::text
        END AS profile_photo_drive_file_id,
    r.ready_for_adoption,
    r.is_public_visible,
    r.good_with_dogs,
    r.good_with_cats,
    r.good_with_children,
    r.energy_level,
        CASE
            WHEN (r.text_approval = 'public_ok'::text) THEN private.approved_translations('residents'::text, r.id)
            ELSE NULL::jsonb
        END AS translations,
        CASE
            WHEN (s.current_status = ANY (ARRAY['Adopted'::text, 'Deceased'::text])) THEN s.current_status
            ELSE 'Resident'::text
        END AS status,
    private.labels_keep(jsonb_build_object('breed', (r.labels -> 'breed'::text), 'colour', (r.labels -> 'colour'::text))) AS labels
   FROM (residents r
     LEFT JOIN private.resident_current_state s ON ((s.resident_id = r.id)))
  WHERE (r.shelter_id = current_shelter_id());
alter view public.public_resident_cards owner to rls_definer;
revoke all on public.public_resident_cards from public, anon, authenticated, service_role;
grant select, maintain on public.public_resident_cards to authenticated;
grant insert, select, update, delete, truncate, references, trigger, maintain on public.public_resident_cards to service_role;
grant select on public.public_resident_cards to anon;

create view public.public_enclosures as
SELECT e.id,
    e.name,
    z.name AS zone_name,
    COALESCE(( SELECT jsonb_agg(to_jsonb(c.*) ORDER BY c.name, c.resident_code) AS jsonb_agg
           FROM ((private.resident_current_state s
             JOIN public_resident_cards c ON ((c.id = s.resident_id)))
             JOIN residents r ON ((r.id = s.resident_id)))
          WHERE ((s.current_enclosure_id = e.id) AND (r.id IN ( SELECT on_website.resident_id
                   FROM private.on_website)))), '[]'::jsonb) AS residents,
    e.short_code,
    (NOT (e.shelter_id IS DISTINCT FROM current_shelter_id())) AS in_this_shelter,
    private.labels_keep(jsonb_build_object('name', (e.labels -> 'name'::text), 'zone_name', (z.labels -> 'name'::text))) AS labels
   FROM (enclosures e
     JOIN zones z ON ((z.id = e.zone_id)))
  WHERE (z.name <> 'Lifecycle'::text);
alter view public.public_enclosures owner to rls_definer;
revoke all on public.public_enclosures from public, anon, authenticated, service_role;
grant select, maintain on public.public_enclosures to authenticated;
grant insert, select, update, delete, truncate, references, trigger, maintain on public.public_enclosures to service_role;
grant select on public.public_enclosures to anon;

create view public.public_projects as
SELECT id,
    top_level_category AS category,
    name AS title,
    summary,
    project_date,
    location,
    COALESCE(project_date, (created_at)::date) AS sort_date,
    COALESCE(( SELECT a.drive_file_id
           FROM attachments a
          WHERE ((a.id = f.cover_attachment_id) AND (a.approved_at IS NOT NULL))), ( SELECT a.drive_file_id
           FROM attachments a
          WHERE ((a.owner_type = 'project'::attachment_owner_type) AND (a.owner_id = f.id) AND (a.approved_at IS NOT NULL))
          ORDER BY a.sort_order, a.uploaded_at
         LIMIT 1)) AS cover_drive_file_id,
    (( SELECT count(*) AS count
           FROM attachments a
          WHERE ((a.owner_type = 'project'::attachment_owner_type) AND (a.owner_id = f.id) AND (a.approved_at IS NOT NULL))))::integer AS photo_count,
    private.approved_translations('project_folders'::text, id) AS translations,
    private.labels_keep(jsonb_build_object('title', (labels -> 'name'::text))) AS labels
   FROM project_folders f
  WHERE ((is_public = true) AND (parent_folder_id IS NOT NULL) AND (text_approval = 'public_ok'::text));
alter view public.public_projects owner to rls_definer;
revoke all on public.public_projects from public, anon, authenticated, service_role;
grant select, maintain on public.public_projects to authenticated;
grant insert, select, update, delete, truncate, references, trigger, maintain on public.public_projects to service_role;
grant select on public.public_projects to anon;

create view public.public_fundraising_events as
SELECT id,
    title,
    summary,
    description,
    event_date,
    end_date,
    location,
    status,
    social_links,
    ( SELECT a.id
           FROM public_appeals a
          WHERE (a.id = e.appeal_id)) AS appeal_id,
    ( SELECT p.id
           FROM public_projects p
          WHERE (p.id = e.project_folder_id)) AS project_folder_id,
    ( SELECT att.drive_file_id
           FROM (fundraising_event_photos p
             JOIN attachments att ON ((att.id = p.attachment_id)))
          WHERE ((p.event_id = e.id) AND p.is_cover AND (NOT p.is_meme) AND (att.owner_type = 'event'::attachment_owner_type) AND (att.owner_id = e.id) AND (att.approved_at IS NOT NULL) AND (att.file_name ~* '\.(jpe?g|png|webp|heic|heif|gif)$'::text))) AS cover_drive_file_id,
    published_at,
    private.approved_translations('fundraising_events'::text, id) AS translations
   FROM fundraising_events e
  WHERE (published AND (status <> 'cancelled'::text) AND (text_approval = 'public_ok'::text));
alter view public.public_fundraising_events owner to rls_definer;
revoke all on public.public_fundraising_events from public, anon, authenticated, service_role;
grant select, maintain on public.public_fundraising_events to authenticated;
grant insert, select, update, delete, truncate, references, trigger, maintain on public.public_fundraising_events to service_role;
grant select on public.public_fundraising_events to anon;
comment on view public.public_fundraising_events is $cmt$Published, not cancelled fundraising events for the public site (0314). Owner-run. Links to an appeal or project only when that one is public itself.$cmt$;
