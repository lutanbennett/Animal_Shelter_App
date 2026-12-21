-- #rvhub t7 (0595): upload_uploader_names returns names (never emails) to a login holding an upload card, in its own shelter only.
-- Run: node scripts/run-harness.mjs supabase/harness/upload_uploader_names.sql   (passes by raising 'HARNESS OK upload uploader names')
-- request.jwt.claims is set on every probe (role=authenticated, and role=anon for the signed-out one), so is_trusted_caller() is false.
begin;
do $$
declare u1 uuid; u2 uuid; u3 uuid; sh uuid; sh2 uuid; rid uuid; rid2 uuid; n int; cols text;
begin
  select id into sh from shelters order by created_at limit 1;
  select id into sh2 from shelters where id <> sh limit 1;
  if sh2 is null then raise exception 'dev has no second shelter'; end if;
  select array_agg(id order by created_at) into cols from (select id, created_at from auth.users where email is not null limit 3) x;
  select (cols::uuid[])[1], (cols::uuid[])[2], (cols::uuid[])[3] into u1, u2, u3;
  delete from public.user_roles where user_id in (u1, u2, u3);
  insert into public.roles (shelter_id, key, name, kind) values (sh, 'zz_up_names', 'ZZ upload', 'custom') returning id into rid;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'photos.shelter_add', 2, sh);
  insert into public.roles (shelter_id, key, name, kind) values (sh2, 'zz_up_other', 'ZZ other', 'custom') returning id into rid2;
  insert into public.user_roles (user_id, role_id, shelter_id) values (u1, rid, sh), (u2, rid, sh), (u3, rid2, sh2);

  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u1, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', sh)::text, true);
  select count(*) into n from upload_uploader_names(array[u1, u2, u3]);
  if n <> 2 then raise exception 'card holder got % names, wanted 2 (own shelter only)', n; end if;
  if exists (select 1 from upload_uploader_names(array[u3])) then raise exception 'another shelter''s login leaked'; end if;
  if exists (select 1 from upload_uploader_names(array[u1, u2]) where display_name like '%@%') then raise exception 'an email came back'; end if;
  reset role;

  -- no card: nothing
  delete from public.role_permissions where role_id = rid;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u1, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into n from upload_uploader_names(array[u1, u2]);
  if n <> 0 then raise exception 'a login with no card got names'; end if;
  reset role;

  -- signed out: refused outright
  set local role anon;
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  begin
    perform * from upload_uploader_names(array[u1]);
    raise exception 'anon was allowed to call it';
  exception when insufficient_privilege then null;
  end;
  reset role;
  raise exception 'HARNESS OK upload uploader names';
end $$;
rollback;
