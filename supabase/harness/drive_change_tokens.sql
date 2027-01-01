-- #stkjb t6 (0683): record_drive_changes() takes gone files off the size ledger, lists every record holding one, and drops
-- a restored file from that list. Rolls back. Proves nothing about anon or shelter scoping.
-- Run: node scripts/run-harness.mjs supabase/harness/drive_change_tokens.sql   (passes by raising 'HARNESS OK')
begin;
do $$
declare
  s uuid := (select id from public.shelters order by created_at, id limit 1);
  r jsonb;
begin
  perform set_config('request.headers', json_build_object('x-shelter-id', s::text)::text, true);
  delete from public.drive_link_checks where shelter_id = s;
  insert into public.drive_link_checks (shelter_id, ids_asked, ids_unasked) values (s, 1, 0);
  insert into public.drive_change_tokens (shelter_id, page_token, credential, baseline_done) values (s, '1', 'x', true)
    on conflict (shelter_id) do update set page_token = '1';
  insert into public.memes (shelter_id, drive_file_id, title) values (s, 'zz-harness-gone-1', 'zz harness');
  insert into public.drive_file_sizes (shelter_id, drive_file_id, size_bytes) values (s, 'zz-harness-gone-1', 5);
  r := public.record_drive_changes(s, '[{"drive_id":"zz-harness-gone-1","answer":"trashed"}]', '{}', '2', true);
  if r <> '{"dead":1,"removed":1}'::jsonb then raise exception 'FAIL counts %', r; end if;
  if exists (select 1 from public.drive_file_sizes where drive_file_id = 'zz-harness-gone-1') then raise exception 'FAIL ledger row kept'; end if;
  if (select count(*) from public.drive_dead_links where dead_drive_id = 'zz-harness-gone-1' and kind = 'app_link' and answer = 'trashed') <> 1 then raise exception 'FAIL not listed'; end if;
  if (select page_token from public.drive_change_tokens where shelter_id = s) <> '2' then raise exception 'FAIL token'; end if;
  if (select changes_checked_at from public.drive_link_checks where shelter_id = s) is null then raise exception 'FAIL no date'; end if;
  perform public.record_drive_changes(s, '[]', array['zz-harness-gone-1'], '3', false);
  if exists (select 1 from public.drive_dead_links where dead_drive_id = 'zz-harness-gone-1') then raise exception 'FAIL restored file still listed'; end if;
  raise exception 'HARNESS OK';
end $$;
rollback;
