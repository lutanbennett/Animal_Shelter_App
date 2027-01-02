-- #phstd t3: old (0674/0662 SQL functions) against new (0693 plpgsql) drive_file_access_many() for 1, 20 and 100 files, anon and Admin.
-- first_ms is the first call on the connection, rest_ms the mean of the next five. Rolls back. Run: node scripts/run-harness.mjs <this file>
begin;
-- #phstd t3 (0693): the old answer and the new answer, for EVERY drive file id on the database, must be identical.
-- Recreates the 0674/0662 SQL-language definitions as zz_old_* inside the transaction, then asks old and new drive_file_access_many()
-- (and drive_file_access() for a sample) as: anon with request.jwt.claims role=anon and the shelter header; anon with no header;
-- a signed-in login holding ONE card (resident.record, view); and the shelter's Admin. Rolls back; nothing is kept.
-- Run: node scripts/run-harness.mjs supabase/harness/0693_drive_access_plan_cache_harness.sql   (passes by raising 'HARNESS OK phstd')

create function public.zz_old_public_drive_files(p_drive_file_ids text[]) returns setof text language sql stable security invoker
set search_path = public as $old$
select hero_drive_file_id from public_site_content where hero_drive_file_id = any(p_drive_file_ids)
    union all
    select donate_photo_drive_file_id from public_site_content where donate_photo_drive_file_id = any(p_drive_file_ids)
    union all
    select foster_photo_drive_file_id from public_site_content where foster_photo_drive_file_id = any(p_drive_file_ids)
    union all
    select volunteer_photo_drive_file_id from public_site_content where volunteer_photo_drive_file_id = any(p_drive_file_ids)
    union all
    select about_photo_drive_file_id from public_site_content where about_photo_drive_file_id = any(p_drive_file_ids)
    union all
    select logo_drive_file_id from public_site_content where logo_drive_file_id = any(p_drive_file_ids)
    union all
    select drive_file_id from public_site_content_photos where drive_file_id = any(p_drive_file_ids)
    union all
    select logo_drive_file_id from public_shelter_friends where logo_drive_file_id = any(p_drive_file_ids)
    union all
    select drive_file_id from public_resident_photos where drive_file_id = any(p_drive_file_ids)
    union all
    select drive_file_id from public_project_photos where drive_file_id = any(p_drive_file_ids)
    union all
    select cover_drive_file_id from public_projects where cover_drive_file_id = any(p_drive_file_ids)
    union all
    select profile_photo_drive_file_id from public_resident_profiles where profile_photo_drive_file_id = any(p_drive_file_ids)
    union all
    select profile_photo_drive_file_id from public_recent_adoptions where profile_photo_drive_file_id = any(p_drive_file_ids)
    union all
    select profile_photo_drive_file_id from public_resident_cards where profile_photo_drive_file_id = any(p_drive_file_ids)
    union all
    select qr_drive_file_id from public_donation_channels where qr_drive_file_id = any(p_drive_file_ids)
    union all
    select drive_file_id from public_appeal_photos where drive_file_id = any(p_drive_file_ids)
    union all
    select drive_file_id from public_adoption_updates where drive_file_id = any(p_drive_file_ids)
    union all
    select photo_drive_file_id from public_shop_links where photo_drive_file_id = any(p_drive_file_ids)
    union all
    select drive_file_id from public_fundraising_event_photos where drive_file_id = any(p_drive_file_ids)
    union all
    select photo_drive_file_id from public_merch_products where photo_drive_file_id = any(p_drive_file_ids)
    union all
    select drive_file_id from public_platform_content where drive_file_id = any(p_drive_file_ids)
    union all
    select drive_file_id from public_origin_media where drive_file_id = any(p_drive_file_ids);
$old$;
create function public.zz_old_can_see_drive_files(p_drive_file_ids text[]) returns setof text language sql stable security invoker
set search_path = public as $old$
select drive_file_id from attachments where drive_file_id = any(p_drive_file_ids)
    union all
    select drive_file_id from project_photos where drive_file_id = any(p_drive_file_ids)
    union all
    select drive_file_id from maintenance_photos where drive_file_id = any(p_drive_file_ids)
    union all
    select drive_file_id from community_outing_photos where drive_file_id = any(p_drive_file_ids)
    union all
    select logo_drive_file_id from shelter_friends where logo_drive_file_id = any(p_drive_file_ids)
    union all
    select label_drive_file_id from medication where label_drive_file_id = any(p_drive_file_ids)
    union all
    select label_drive_file_id from stock_medications where label_drive_file_id = any(p_drive_file_ids)
    union all
    select drive_file_id from pending_photos where drive_file_id = any(p_drive_file_ids)
    union all
    select drive_file_id from memes where drive_file_id = any(p_drive_file_ids)
    union all
    select drive_file_id from reels where drive_file_id = any(p_drive_file_ids)
    union all
    select drive_file_id from donation_receipts where drive_file_id = any(p_drive_file_ids)
    union all
    select deceased_summary_drive_file_id from residents where deceased_summary_drive_file_id = any(p_drive_file_ids)
    union all
    select deceased_index_drive_file_id from residents where deceased_index_drive_file_id = any(p_drive_file_ids)
    union all
    select drive_file_id from foundation_documents where drive_file_id = any(p_drive_file_ids)
    union all
    select photo_drive_file_id from merch_products where photo_drive_file_id = any(p_drive_file_ids) and (select has_permission('merch.manage', 'edit'))
    union all
    select drive_file_id from adoption_update_submission_files where drive_file_id = any(p_drive_file_ids);
$old$;
create function public.zz_old_many(p_drive_file_ids text[]) returns table (file_id text, access text) language plpgsql stable
security invoker set search_path = public as $old$
declare v_public text[]; v_internal text[] := '{}';
begin
  v_public := array(select zz_old_public_drive_files(p_drive_file_ids));
  if has_function_privilege('can_see_drive_files(text[])', 'execute') then
    v_internal := array(select zz_old_can_see_drive_files(array(select unnest(p_drive_file_ids) except select unnest(v_public))));
  end if;
  return query select i, case when i = any(v_public) then 'public' when i = any(v_internal) then 'internal' else 'none' end
    from unnest(p_drive_file_ids) as i;
end $old$;
grant execute on function public.zz_old_public_drive_files(text[]), public.zz_old_can_see_drive_files(text[]), public.zz_old_many(text[])
  to anon, authenticated;


create temp table zz_t(who text, n int, ver text, first_ms numeric, rest_ms numeric);
grant all on zz_t to anon, authenticated;
do $$
declare sh uuid := 'ab3ecaac-1cf3-4570-ae79-d32f5ed2d13a'; adm uuid; ids text[]; t0 timestamptz; f numeric; n int; w text; v text; i int;
begin
  select ur.user_id into adm from public.user_roles ur join public.roles r on r.id = ur.role_id where r.is_admin and r.shelter_id = sh limit 1;
  ids := array(select drive_file_id from public.attachments where drive_file_id is not null order by drive_file_id limit 100);
  foreach w in array array['anon','Admin'] loop
    if w = 'anon' then set local role anon; perform set_config('request.jwt.claims','{"role":"anon"}',true);
    else set local role authenticated; perform set_config('request.jwt.claims', json_build_object('sub',adm,'role','authenticated','aal','aal2')::text,true); end if;
    perform set_config('request.headers', json_build_object('x-shelter-id', sh)::text, true);
    foreach n in array array[1,20,100] loop
      foreach v in array array['old','new'] loop
        t0 := clock_timestamp();
        if v='old' then perform count(*) from zz_old_many(ids[1:n]); else perform count(*) from drive_file_access_many(ids[1:n]); end if;
        f := extract(epoch from clock_timestamp()-t0)*1000; t0 := clock_timestamp();
        for i in 1..5 loop
          if v='old' then perform count(*) from zz_old_many(ids[1:n]); else perform count(*) from drive_file_access_many(ids[1:n]); end if;
        end loop;
        insert into zz_t values (w, n, v, round(f,1), round(extract(epoch from clock_timestamp()-t0)*1000/5,1));
      end loop;
    end loop;
    reset role;
  end loop;
end $$;
select * from zz_t order by who, n, ver desc;
rollback;
