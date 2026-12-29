-- #lngav t1 (0658): two lists per shelter; `languages` is their union; English cannot be dropped; strangers are refused. Rolls back.
-- Proves nothing about anon or shelter scoping (the Management API sends no claims).
-- Run: node scripts/run-harness.mjs supabase/harness/0658_shelter_languages_harness.sql   (passes by raising 'HARNESS OK 0658')
begin;
do $$
declare v_id uuid; r record;
begin
  if exists (select 1 from public.shelters where not ('en' = any (app_languages) and 'en' = any (website_languages))) then
    raise exception 'a shelter lacks English';
  end if;
  if private.clean_languages(array['th','th','bad value']) <> array['en','th'] then raise exception 'clean'; end if;
  select id into v_id from public.shelters order by created_at limit 1;
  begin
    update public.shelters set app_languages = array['th'] where id = v_id;
    raise exception 'app list without English accepted';
  exception when check_violation then null;
  end;
  begin
    perform public.product_admin_set_shelter_languages(v_id, array['en'], array['en']);
    raise exception 'a non product admin wrote the lists';
  exception when insufficient_privilege then null;
  end;
  select count(*) as n into r from public.product_admin_shelter_languages();
  if r.n <> 0 then raise exception 'a non product admin read the lists'; end if;
  raise exception 'HARNESS OK 0658';
end $$;
rollback;
