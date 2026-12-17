-- #dlnkc t3 (0562). begin ... rollback; the message it raises is the result.
-- Sets request.jwt.claims with a real role and SET LOCAL ROLE, so the policies and has_permission() are really asked.
-- The anon block runs as role anon with anon claims.
begin;
do $$
declare
  v_shelter uuid; v_other uuid; v_user uuid; v_role uuid; v_res uuid; v_dead uuid; v_gone_res uuid; v_n int; v_txt text;
  v_att uuid; d_att uuid; d_prof uuid;
begin
  select id into v_shelter from shelters order by created_at, id limit 1;
  select id into v_other from shelters where id <> v_shelter order by created_at, id limit 1;
  select u.id into v_user from auth.users u where not exists (select 1 from user_roles x where x.user_id = u.id) limit 1;
  if v_user is null or v_other is null then raise exception 'HARNESS: dev lacks a spare login or a second shelter'; end if;
  perform set_config('request.headers', json_build_object('x-shelter-id', v_shelter::text)::text, true);
  insert into roles (key, name, shelter_id, kind) values ('harness_dr', 'harness drive', v_shelter, 'custom') returning id into v_role;
  insert into user_roles (user_id, role_id, shelter_id, is_main) values (v_user, v_role, v_shelter, true);
  insert into residents (name, species, profile_photo_drive_file_id) values ('Harness Drive', 'dog', 'harness-profile-dead') returning id into v_res;
  insert into attachments (owner_type, owner_id, drive_file_id) values ('resident', v_res, 'harness-att-dead') returning id into v_att;
  insert into drive_link_checks (shelter_id, ids_asked) values (v_shelter, 2) on conflict (shelter_id) do nothing;
  insert into drive_dead_links (shelter_id, table_name, column_name, row_id, dead_drive_id, kind, answer)
    values (v_shelter, 'attachments', 'drive_file_id', v_att::text, 'harness-att-dead', 'app_link', '404') returning id into d_att;
  insert into drive_dead_links (shelter_id, table_name, column_name, row_id, dead_drive_id, kind, answer)
    values (v_shelter, 'residents', 'profile_photo_drive_file_id', v_res::text, 'harness-profile-dead', 'app_link', '404') returning id into d_prof;
  insert into drive_mirror_gone (shelter_id, gone_drive_id, path, gone_at) values (v_shelter, 'harness-att-dead', 'a/b.jpg', now());

  -- anon: reads nothing and runs nothing.
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  begin perform count(*) from drive_mirror_gone; raise exception 'HARNESS FAIL: anon read the Pi list'; exception when insufficient_privilege then null; end;
  begin perform count(*) from drive_removed_links; raise exception 'HARNESS FAIL: anon read removals'; exception when insufficient_privilege then null; end;
  begin perform remove_dead_drive_link(d_att); raise exception 'HARNESS FAIL: anon removed'; exception when insufficient_privilege then null; end;
  reset role;

  -- A login without the card.
  perform set_config('request.jwt.claims', json_build_object('sub', v_user::text, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into v_n from drive_mirror_gone;
  if v_n <> 0 then raise exception 'HARNESS FAIL: no card read the Pi list'; end if;
  begin perform remove_dead_drive_link(d_att); raise exception 'HARNESS FAIL: no card removed'; exception when insufficient_privilege then null; end;
  begin perform repoint_dead_drive_link(d_prof, 'harness-newfile-123'); raise exception 'HARNESS FAIL: no card repointed'; exception when insufficient_privilege then null; end;
  reset role;

  insert into role_cards (role_id, card) values (v_role, 'drive_links');
  insert into role_permissions (role_id, activity, level) values (v_role, 'files.dead_links', 2) on conflict do nothing;
  set local role authenticated;
  -- Another shelter cannot reach this shelter's dead row.
  perform set_config('request.headers', json_build_object('x-shelter-id', v_other::text)::text, true);
  begin perform repoint_dead_drive_link(d_prof, 'harness-newfile-123'); raise exception 'HARNESS FAIL: crossed shelters'; exception when others then
    if sqlerrm like 'HARNESS%' then raise; end if; end;
  perform set_config('request.headers', json_build_object('x-shelter-id', v_shelter::text)::text, true);
  begin perform repoint_dead_drive_link(d_prof, 'nope'); raise exception 'HARNESS FAIL: bad id accepted'; exception when others then
    if sqlerrm <> 'drive_links.bad_id' then raise; end if; end;
  perform repoint_dead_drive_link(d_prof, 'harness-newfile-123');
  perform repoint_dead_drive_link(d_att, 'harness-attnew-123');
  reset role;
  insert into drive_dead_links (id, shelter_id, table_name, column_name, row_id, dead_drive_id, kind, answer)
    values (d_att, v_shelter, 'attachments', 'drive_file_id', v_att::text, 'harness-attnew-123', 'app_link', '404');
  update attachments set drive_file_id = 'harness-attnew-123' where id = v_att;
  set local role authenticated;
  perform remove_dead_drive_link(d_att);
  select count(*) into v_n from drive_removed_links where old_drive_id = 'harness-attnew-123' and old_row ->> 'drive_file_id' = 'harness-attnew-123';
  if v_n <> 1 then raise exception 'HARNESS FAIL: the old row was not kept'; end if;
  select count(*) into v_n from drive_mirror_gone where gone_drive_id = 'harness-att-dead';
  if v_n <> 1 then raise exception 'HARNESS FAIL: the card cannot read the Pi list'; end if;
  begin insert into drive_mirror_gone (gone_drive_id, path, gone_at) values ('x', 'y', now()); raise exception 'HARNESS FAIL: a login wrote the Pi list'; exception when insufficient_privilege then null; end;
  reset role;

  select profile_photo_drive_file_id into v_txt from residents where id = v_res;
  if v_txt <> 'harness-newfile-123' then raise exception 'HARNESS FAIL: profile not repointed (%)', v_txt; end if;
  select count(*) into v_n from attachments where id = v_att;
  if v_n <> 0 then raise exception 'HARNESS FAIL: the attachment row remains'; end if;
  select count(*) into v_n from drive_dead_links where id in (d_att, d_prof);
  if v_n <> 0 then raise exception 'HARNESS FAIL: resolved rows still listed'; end if;

  raise exception 'HARNESS PASS';
end $$;
rollback;
