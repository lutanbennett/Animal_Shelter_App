-- #sg4lz (0457): product_admin_clear_shelter_google refuses an open shelter and clears a closed one's stored Google rows only. Rolls back.
-- Run: node scripts/run-harness.mjs supabase/harness/clear_shelter_google.sql   (passes by raising 'HARNESS OK ...')
-- Claims: every call runs as role authenticated with request.jwt.claims set (sub, role, aal), so it proves the gate a real
-- signed-in caller meets. It proves nothing about anon beyond the grant (anon holds no execute), and nothing about shelter scoping.
begin;
do $$
declare u uuid; other uuid; sid uuid; failed boolean; msg text; n int;
begin
  select id into u from auth.users where email is not null order by created_at limit 1;
  select id into other from auth.users where email is not null and id not in (select user_id from public.product_admins) order by created_at limit 1;
  insert into public.product_admins (user_id) values (u) on conflict do nothing;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  sid := public.product_admin_create_shelter('zz-sg4lz', 'ZZ sg4lz throwaway');
  reset role;
  update public.shelters set drive_root_folder_id = 'zz-folder-untouched' where id = sid;
  insert into public.shelter_drive_credentials (shelter_id, oauth_client_id, oauth_client_secret_enc, refresh_token_enc, drive_account_email, token_status)
    values (sid, 'zz-client', 'zz-secret-enc', 'zz-refresh-enc', 'zz@example.invalid', 'ok');
  insert into public.shelter_calendar_credentials (shelter_id, calendar_id, oauth_client_id, oauth_client_secret_enc, refresh_token_enc)
    values (sid, 'zz-cal', 'zz-client', 'zz-secret-enc', 'zz-refresh-enc');

  -- 1. OPEN shelter: refused, in words, and nothing removed.
  set local role authenticated;
  failed := false;
  begin perform public.product_admin_clear_shelter_google(sid); exception when others then failed := true; msg := sqlerrm; end;
  reset role;
  if not failed or msg <> 'this shelter is still open; close it first' then raise exception 'open shelter not refused properly: %', msg; end if;
  if (select count(*) from public.shelter_drive_credentials where shelter_id = sid) <> 1 then raise exception 'open refusal removed the drive row'; end if;

  set local role authenticated;
  perform public.product_admin_set_shelter_archived(sid, true);

  -- 2. aal1 refused, even on a closed shelter.
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  failed := false;
  begin perform public.product_admin_clear_shelter_google(sid); exception when others then failed := true; msg := sqlerrm; end;
  if not failed or msg <> 'second step (aal2) required' then raise exception 'aal1 not refused: %', msg; end if;

  -- 3. A signed-in login that is not a product administrator refused.
  if other is not null then
    perform set_config('request.jwt.claims', json_build_object('sub', other, 'role', 'authenticated', 'aal', 'aal2')::text, true);
    failed := false;
    begin perform public.product_admin_clear_shelter_google(sid); exception when others then failed := true; msg := sqlerrm; end;
    if not failed or msg <> 'product admin only' then raise exception 'non product admin not refused: %', msg; end if;
  end if;

  -- 4. Closed shelter, product admin at aal2: both rows gone, folder id untouched, shelter row still there.
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  n := public.product_admin_clear_shelter_google(sid);
  reset role;
  if n <> 2 then raise exception 'expected 2 rows cleared, got %', n; end if;
  if exists (select 1 from public.shelter_drive_credentials where shelter_id = sid) then raise exception 'drive row still there'; end if;
  if exists (select 1 from public.shelter_calendar_credentials where shelter_id = sid) then raise exception 'calendar row still there'; end if;
  if (select drive_root_folder_id from public.shelters where id = sid) is distinct from 'zz-folder-untouched' then raise exception 'folder id touched'; end if;

  -- 5. A second press is harmless and says nothing was stored.
  set local role authenticated;
  n := public.product_admin_clear_shelter_google(sid);
  reset role;
  if n <> 0 then raise exception 'second press returned %', n; end if;

  raise exception 'HARNESS OK clear_shelter_google: open refused in words, aal1 refused, non-admin refused (%), closed cleared 2 rows, folder untouched, repeat 0', (other is not null);
end;
$$;
rollback;
