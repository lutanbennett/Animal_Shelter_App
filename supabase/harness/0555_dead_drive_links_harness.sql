-- #dlnkc t1 (0555). begin ... rollback; the message it raises is the result.
-- Run as the Management API. It sets request.jwt.claims with a real role and SET LOCAL ROLE authenticated, so the row
-- policies (card and shelter) and has_permission() are really asked. It proves nothing about anon beyond the grants.
begin;
do $$
declare
  v_shelter uuid; v_other_shelter uuid; v_user uuid; v_role uuid; v_n int; v_dead jsonb;
begin
  select id into v_shelter from shelters order by created_at, id limit 1;
  select id into v_other_shelter from shelters where id <> v_shelter order by created_at, id limit 1;
  select u.id into v_user from auth.users u where not exists (select 1 from user_roles x where x.user_id = u.id) limit 1;
  if v_user is null or v_other_shelter is null then raise exception 'HARNESS: dev lacks a spare login or a second shelter'; end if;
  perform set_config('request.headers', json_build_object('x-shelter-id', v_shelter::text)::text, true);
  insert into roles (key, name, shelter_id, kind) values ('harness_drive', 'harness drive', v_shelter, 'custom') returning id into v_role;
  insert into user_roles (user_id, role_id, shelter_id, is_main) values (v_user, v_role, v_shelter, true);
  insert into drive_file_sizes (drive_file_id, shelter_id, size_bytes) values ('harness-dead', v_shelter, 1), ('harness-live', v_shelter, 1);

  select count(*) into v_n from drive_ids_stored(v_shelter) where table_name = 'drive_file_sizes' and drive_id in ('harness-dead', 'harness-live');
  if v_n <> 2 then raise exception 'HARNESS FAIL: the walk found % of 2 ledger ids', v_n; end if;

  v_dead := '[{"table":"drive_file_sizes","column":"drive_file_id","drive_id":"harness-dead","answer":"404"},
              {"table":"attachments","column":"drive_file_id","row_id":"x","drive_id":"harness-app","answer":"404"}]';
  set local role service_role;
  perform record_drive_link_check(v_shelter, 10, 0, v_dead);
  perform count(*) from drive_ids_stored(v_shelter);
  reset role;

  -- Without the card: reads nothing, clears nothing.
  perform set_config('request.jwt.claims', json_build_object('sub', v_user::text, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select (select count(*) from drive_link_checks) + (select count(*) from drive_dead_links) into v_n;
  if v_n <> 0 then raise exception 'HARNESS FAIL: a login without the card read % rows', v_n; end if;
  begin
    perform clear_dead_drive_sizes();
    raise exception 'HARNESS FAIL: a login without the card cleared';
  exception when insufficient_privilege then null; end;
  reset role;

  insert into role_cards (role_id, card) values (v_role, 'drive_links');
  insert into role_permissions (role_id, activity, level) values (v_role, 'files.dead_links', 2)
    on conflict do nothing;
  set local role authenticated;
  select count(*) into v_n from drive_dead_links where dead_drive_id like 'harness-%';
  if v_n <> 2 then raise exception 'HARNESS FAIL: the card reads % of 2', v_n; end if;
  -- Another shelter's result is not this login's.
  perform set_config('request.headers', json_build_object('x-shelter-id', v_other_shelter::text)::text, true);
  select count(*) into v_n from drive_dead_links where dead_drive_id like 'harness-%';
  if v_n <> 0 then raise exception 'HARNESS FAIL: read across shelters'; end if;
  perform set_config('request.headers', json_build_object('x-shelter-id', v_shelter::text)::text, true);
  select clear_dead_drive_sizes() into v_n;
  if v_n <> 1 then raise exception 'HARNESS FAIL: cleared % ledger rows, not 1', v_n; end if;
  select count(*) into v_n from drive_dead_links where kind = 'app_link' and dead_drive_id = 'harness-app';
  if v_n <> 1 then raise exception 'HARNESS FAIL: the app link was cleared'; end if;
  begin
    delete from drive_dead_links;
    raise exception 'HARNESS FAIL: a login could delete results directly';
  exception when insufficient_privilege then null; end;
  reset role;
  select count(*) into v_n from drive_file_sizes where drive_file_id in ('harness-dead', 'harness-live');
  if v_n <> 1 then raise exception 'HARNESS FAIL: % ledger rows left, not the live one', v_n; end if;

  raise exception 'HARNESS PASS';
end $$;
rollback;
