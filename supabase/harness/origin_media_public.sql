-- #ostry t7 (0674): an origin's media is born unapproved and only approved media is public. Rolls back.
-- Run: node scripts/run-harness.mjs supabase/harness/origin_media_public.sql   (passes by raising 'HARNESS OK origin media')
begin;
do $$
declare s uuid; r uuid; o uuid; a uuid;
begin
  select shelter_id, id into s, r from public.residents
   where id not in (select x.resident_id from private.resident_current_state x where x.current_status in ('Deceased', 'Adopted'))
     and shelter_id is not null order by created_at limit 1;
  perform set_config('request.headers', json_build_object('x-shelter-id', s)::text, true);
  insert into public.group_origins (shelter_id, name, date) values (s, 'zz origin media', current_date) returning id into o;
  update public.residents set group_origin_id = o, ready_for_adoption = true where id = r;
  insert into public.attachments (shelter_id, owner_type, owner_id, drive_file_id, file_name)
    values (s, 'group_origin', o, 'zz-origin-media', 'zz.jpg') returning id into a;
  if (select approved_at from public.attachments where id = a) is not null then raise exception 'FAIL born approved'; end if;

  set local role anon;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  if exists (select 1 from public.public_origin_media where drive_file_id = 'zz-origin-media') then raise exception 'FAIL waiting file in the view'; end if;
  if public.is_public_drive_file('zz-origin-media') then raise exception 'FAIL proxy serves a waiting file'; end if;
  reset role;

  perform set_config('request.jwt.claims', '', true);
  update public.attachments set approved_at = now() where id = a;
  set local role anon;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  if not exists (select 1 from public.public_origin_media where resident_id = r and drive_file_id = 'zz-origin-media') then raise exception 'FAIL approved file missing'; end if;
  if not public.is_public_drive_file('zz-origin-media') then raise exception 'FAIL proxy refuses an approved file'; end if;
  reset role;

  raise exception 'HARNESS OK origin media';
end $$;
rollback;
