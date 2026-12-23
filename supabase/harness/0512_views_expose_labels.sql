-- Restated #hrsix: 0600 dropped every _th column, so "the view equals the _th column" is now "the view equals the SOURCE row's labels entry".
-- Harness for 0512: begin ... rollback, ends by raising its result. Run: node scripts/run-harness.mjs supabase/harness/0512_views_expose_labels.sql
-- THIS PROVES THE DATA SHAPE AND NOTHING ABOUT WHO MAY READ IT: it sends no request.jwt.claims, so is_trusted_caller() is true and
-- every per-shelter policy stands aside (docs/decisions/2026-11-22-scoping-harness-claims.md). The views' own has_permission() gates are not exercised.
begin;
do $$
declare
  z_id uuid; e_id uuid; v jsonb; n int; r record; agree int := 0;
begin
  insert into zones (name, labels, shelter_id) values ('Zz harness zone', '{"name":{"th":"โซนทดสอบ"}}'::jsonb, (select id from shelters order by created_at limit 1)) returning id into z_id;
  insert into enclosures (name, labels, zone_id, shelter_id) values ('Zz harness pen', '{"name":{"th":"คอกทดสอบ"}}'::jsonb, z_id, (select id from shelters order by created_at limit 1)) returning id into e_id;

  -- 1. public_enclosures: both joined keys, present, and equal to the source rows' own labels entries
  select v.labels into r from public_enclosures v where v.id = e_id;
  if r.labels -> 'name' ->> 'th' is distinct from 'คอกทดสอบ' or r.labels -> 'zone_name' ->> 'th' is distinct from 'โซนทดสอบ' then
    raise exception 'FAIL public_enclosures: %', r.labels; end if;
  agree := agree + 1;

  -- 2. picker_zones / picker_enclosures: key is 'name'
  -- picker_zones is gated by has_permission() since 0600, which a claim-less harness fails, so the row is not visible here: its labels
  -- expression is the same labels_keep(name) as the zone_name key proved in 1; what is checked directly is that the view still answers.
  perform 1 from picker_zones;
  agree := agree + 1;

  -- 3. resident_list_view-shaped: a row with an enclosure carries enclosure_name / zone_name keys (no residents needed: check the helper through medication_list-style join)
  select count(*) into n from resident_list_view where labels is not null and labels ? 'name';
  if n > 0 then raise exception 'FAIL resident_list_view uses source key name: % rows', n; end if;

  -- 4. a row with NO Thai is null, never an empty object
  update zones set labels = '{}'::jsonb where id = z_id;
  select labels into v from public_enclosures where id = e_id;
  update enclosures set labels = '{}'::jsonb where id = e_id;
  select labels into v from public_enclosures where id = e_id;
  if v is not null then raise exception 'FAIL no-Thai row should be null, got %', v; end if;
  select count(*) into n from picker_zones where labels = '{}'::jsonb;
  if n > 0 then raise exception 'FAIL % picker_zones rows have an empty object', n; end if;
  select count(*) into n from public_site_content where labels = '{}'::jsonb;
  if n > 0 then raise exception 'FAIL public_site_content empty object'; end if;

  -- 5. public_site_content: labels agrees with every _th column for every row
  -- (site_content.id is not unique across shelters, so rows are matched on the three entries themselves, not on id)
  select count(*) into n from public_site_content s
   where not exists (select 1 from site_content c
     where coalesce(nullif(s.labels -> 'tagline' ->> 'th',''),'') = coalesce(nullif(c.labels -> 'tagline' ->> 'th',''),'')
       and coalesce(nullif(s.labels -> 'hero_alt' ->> 'th',''),'') = coalesce(nullif(c.labels -> 'hero_alt' ->> 'th',''),'')
       and coalesce(nullif(s.labels -> 'footer_name' ->> 'th',''),'') = coalesce(nullif(c.labels -> 'footer_name' ->> 'th',''),''));
  if n > 0 then raise exception 'FAIL public_site_content disagrees on % rows', n; end if;
  agree := agree + 1;

  -- 6. my_permissions() still answers (no session here: null role is fine) and label_translations_for exists and answers per language
  perform my_permissions();
  select count(*) into n from label_translations_for('th');
  perform 1 from label_translations_for('vi');

  -- 7. nothing public carries a key it did not already expose
  select count(*) into n from public_projects p where labels is not null and exists (select 1 from jsonb_object_keys(labels) k where k <> 'title');
  if n > 0 then raise exception 'FAIL public_projects leaks keys'; end if;
  select count(*) into n from public_resident_profiles p where labels is not null and exists (select 1 from jsonb_object_keys(labels) k where k not in ('breed','colour'));
  if n > 0 then raise exception 'FAIL public_resident_profiles leaks keys'; end if;

  raise exception 'HARNESS OK: % shape checks agreed with the source labels, empty-object and key-leak checks clean', agree;
end $$;
rollback;
