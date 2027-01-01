-- #jyorg t1 (0684): a recently adopted animal's approved origin story and media are public; nothing else is. Rolls back.
-- Run: node scripts/run-harness.mjs supabase/harness/origin_views_recent_adoptions.sql   (passes by raising 'HARNESS OK origin recent adoptions')
begin;
do $$
declare s uuid; other uuid; r uuid; o uuid; a uuid; w uuid;
begin
  select shelter_id, id into s, r from public.residents
   where id not in (select x.resident_id from private.resident_current_state x where x.current_status in ('Deceased', 'Adopted'))
     and shelter_id is not null order by created_at limit 1;
  select id into other from public.shelters where id <> s limit 1;
  if other is null then raise exception 'FAIL no second shelter on this database'; end if;
  perform set_config('request.headers', json_build_object('x-shelter-id', s)::text, true);
  insert into public.group_origins (shelter_id, name, date, website_story, website_story_text, text_approval)
    values (s, 'zz jyorg origin', current_date, 'separate', 'zz story', 'public_ok') returning id into o;
  update public.residents set group_origin_id = o, is_public_visible = true, ready_for_adoption = false where id = r;
  update public.residents set text_approval = 'public_ok' where id = r;
  update public.group_origins set text_approval = 'public_ok' where id = o;
  insert into public.placement_history (shelter_id, resident_id, placement_type, start_date)
    values (s, r, 'Adopt', now() - interval '1 day');
  insert into public.attachments (shelter_id, owner_type, owner_id, drive_file_id, file_name)
    values (s, 'group_origin', o, 'zz-jyorg-ok', 'zz.jpg') returning id into a;
  insert into public.attachments (shelter_id, owner_type, owner_id, drive_file_id, file_name)
    values (s, 'group_origin', o, 'zz-jyorg-waiting', 'zz2.jpg') returning id into w;
  update public.attachments set approved_at = now() where id = a;

  set local role anon;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  if not exists (select 1 from public.public_recent_adoptions where resident_id = r) then raise exception 'FAIL fixture is not a recent adoption'; end if;
  if not exists (select 1 from public.public_origin_stories where resident_id = r) then raise exception 'FAIL adopted animal story missing'; end if;
  if not exists (select 1 from public.public_origin_media where drive_file_id = 'zz-jyorg-ok') then raise exception 'FAIL adopted animal media missing'; end if;
  if not public.is_public_drive_file('zz-jyorg-ok') then raise exception 'FAIL proxy refuses the approved file'; end if;
  if exists (select 1 from public.public_origin_media where drive_file_id = 'zz-jyorg-waiting') then raise exception 'FAIL unapproved file in view'; end if;
  if public.is_public_drive_file('zz-jyorg-waiting') then raise exception 'FAIL proxy serves an unapproved file'; end if;

  -- another shelter's site
  perform set_config('request.headers', json_build_object('x-shelter-id', other)::text, true);
  if exists (select 1 from public.public_origin_stories where resident_id = r) then raise exception 'FAIL other shelter sees the story'; end if;
  if exists (select 1 from public.public_origin_media where resident_id = r) then raise exception 'FAIL other shelter sees the media'; end if;
  if public.is_public_drive_file('zz-jyorg-ok') then raise exception 'FAIL other shelter proxy serves the file'; end if;
  reset role;

  -- older than the recent-adoptions window: gone again
  perform set_config('request.jwt.claims', '', true);
  perform set_config('request.headers', json_build_object('x-shelter-id', s)::text, true);
  set local session_replication_role = replica;  -- history is immutable; this rolls back
  update public.placement_history set start_date = now() - interval '100 days' where resident_id = r and placement_type = 'Adopt' and end_date is null;
  set local session_replication_role = origin;
  set local role anon;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  if exists (select 1 from public.public_origin_media where resident_id = r) then raise exception 'FAIL old adoption still listed'; end if;
  reset role;

  -- deceased
  perform set_config('request.jwt.claims', '', true);
  set local session_replication_role = replica;
  update public.placement_history set start_date = now() - interval '1 day', placement_type = 'Deceased' where resident_id = r and placement_type = 'Adopt' and end_date is null;
  set local session_replication_role = origin;
  set local role anon;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  if exists (select 1 from public.public_origin_stories where resident_id = r) then raise exception 'FAIL deceased story listed'; end if;
  if exists (select 1 from public.public_origin_media where resident_id = r) then raise exception 'FAIL deceased media listed'; end if;
  reset role;

  raise exception 'HARNESS OK origin recent adoptions';
end $$;
rollback;
