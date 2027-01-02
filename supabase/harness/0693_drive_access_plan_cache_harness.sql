-- #phstd t3 (0693): the old answer and the new answer, for EVERY drive file id on the database, must be identical.
-- Recreates the 0674/0662 SQL-language definitions as zz_old_* inside the transaction, then asks old and new drive_file_access_many()
-- (and drive_file_access() for a sample) as: anon with request.jwt.claims role=anon and the shelter header; anon with no header;
-- a signed-in login holding ONE card (resident.record, view); and the shelter's Admin. Rolls back; nothing is kept.
-- Run: node scripts/run-harness.mjs supabase/harness/0693_drive_access_plan_cache_harness.sql   (passes by raising 'HARNESS OK phstd')
begin;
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

create temp table zz_ids (id text primary key);
create temp table zz_out (ctx text, n int, diffs int, pub int, internal int, none int, single_diffs int);
grant all on zz_ids, zz_out to anon, authenticated;
do $$
declare r record;
begin
  for r in select c.relname, a.attname from pg_class c join pg_attribute a on a.attrelid = c.oid
    where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and a.attname like '%drive_file_id' and not a.attisdropped loop
    execute format('insert into zz_ids select %I from public.%I where %I is not null on conflict do nothing', r.attname, r.relname, r.attname);
  end loop;
  insert into zz_ids values ('zz-no-such-file-1'), ('zz-no-such-file-2') on conflict do nothing;
end $$;

create function pg_temp.zz_compare(p_ctx text) returns void language plpgsql as $f$
declare ids text[]; chunk text[]; n int; d int := 0; p int := 0; it int := 0; no int := 0; sd int := 0; k int; oa text; na text;
begin
  ids := array(select id from zz_ids order by id);
  n := cardinality(ids);
  for k in 0 .. (n - 1) / 200 loop
    chunk := ids[k * 200 + 1 : k * 200 + 200];
    select d + count(*) filter (where o.access is distinct from w.access),
           p + count(*) filter (where w.access = 'public'), it + count(*) filter (where w.access = 'internal'),
           no + count(*) filter (where w.access = 'none')
      into d, p, it, no
      from zz_old_many(chunk) o full join drive_file_access_many(chunk) w on w.file_id = o.file_id;
  end loop;
  for k in 1 .. least(n, 60) loop
    oa := case when exists (select 1 from zz_old_public_drive_files(array[ids[k]])) then 'public'
               when not has_function_privilege('can_see_drive_file(text)', 'execute') then 'none'
               when exists (select 1 from zz_old_can_see_drive_files(array[ids[k]])) then 'internal' else 'none' end;
    na := drive_file_access(ids[k]);
    if oa is distinct from na then sd := sd + 1; end if;
  end loop;
  insert into zz_out values (p_ctx, n, d, p, it, no, sd);
end $f$;
grant execute on function pg_temp.zz_compare(text) to anon, authenticated;

do $$
declare sh uuid := 'ab3ecaac-1cf3-4570-ae79-d32f5ed2d13a'; adm uuid; few uuid; rid uuid; res text;
begin
  select ur.user_id into adm from public.user_roles ur join public.roles r on r.id = ur.role_id
    where r.is_admin and r.shelter_id = sh limit 1;
  if adm is null then raise exception 'no Admin login on the dev shelter'; end if;
  select u.id into few from auth.users u where u.id <> adm order by u.created_at limit 1;
  delete from public.user_roles where user_id = few;          -- rolled back
  delete from public.product_admins where user_id = few;      -- rolled back
  insert into public.roles (shelter_id, key, name, kind) values (sh, 'zz_phstd_one', 'ZZ one card', 'custom') returning id into rid;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'resident.record', 1, sh);
  insert into public.user_roles (user_id, role_id, shelter_id) values (few, rid, sh);

  set local role anon;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  perform set_config('request.headers', json_build_object('x-shelter-id', sh)::text, true);
  perform pg_temp.zz_compare('anon, shelter header');
  perform set_config('request.headers', '{}', true);
  perform pg_temp.zz_compare('anon, no header');
  reset role;

  set local role authenticated;
  perform set_config('request.headers', json_build_object('x-shelter-id', sh)::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', few, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  perform pg_temp.zz_compare('signed in, one card');
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  perform pg_temp.zz_compare('Admin');
  reset role;

  select string_agg(format('%s: %s files, %s differ (public %s, internal %s, none %s; single-file sample differs %s)',
    ctx, n, diffs, pub, internal, none, single_diffs), ' | ') into res from zz_out;
  if exists (select 1 from zz_out where diffs <> 0 or single_diffs <> 0) then raise exception 'HARNESS FAILED phstd: %', res; end if;
  raise exception 'HARNESS OK phstd: %', res;
end $$;
rollback;
