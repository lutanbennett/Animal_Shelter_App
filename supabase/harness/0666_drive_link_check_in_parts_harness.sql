-- #stkjb t2 (0666). begin ... rollback; the message it raises is the result.
-- Run as the Management API and SET LOCAL ROLE service_role, as the Worker's route is. It sets no request.jwt.claims, so
-- it proves nothing about shelter policies or anon; only the grants of the new table and functions.
begin;
do $$
declare
  v_shelter uuid; v_all int; v_seen text[] := '{}'; v_after text := ''; v_slice jsonb; v_ids text[]; v_n int; v_rounds int := 0;
begin
  select id into v_shelter from shelters order by created_at, id limit 1;
  perform set_config('request.headers', json_build_object('x-shelter-id', v_shelter::text)::text, true);
  insert into drive_file_sizes (drive_file_id, shelter_id, size_bytes)
    select 'harness-part-' || g, v_shelter, 1 from generate_series(1, 5) g;

  set local role service_role;
  select count(distinct drive_id) into v_all from drive_ids_stored(v_shelter);
  loop
    v_slice := drive_ids_slice(v_shelter, v_after, 7);
    if (v_slice->>'remaining')::int <> v_all - coalesce(array_length(v_seen, 1), 0) then
      raise exception 'HARNESS FAIL: remaining % after % of %', v_slice->>'remaining', array_length(v_seen, 1), v_all;
    end if;
    select array_agg(id order by id collate "C") into v_ids
      from (select distinct r->>'drive_id' as id from jsonb_array_elements(v_slice->'rows') r) x;
    exit when v_ids is null;
    if array_length(v_ids, 1) > 7 then raise exception 'HARNESS FAIL: a slice of %', array_length(v_ids, 1); end if;
    if v_ids && v_seen then raise exception 'HARNESS FAIL: an id was handed out twice'; end if;
    v_seen := v_seen || v_ids;
    v_after := v_ids[array_length(v_ids, 1)];
    v_rounds := v_rounds + 1;
  end loop;
  if coalesce(array_length(v_seen, 1), 0) <> v_all then raise exception 'HARNESS FAIL: walked % of % ids', array_length(v_seen, 1), v_all; end if;

  insert into drive_link_progress (shelter_id, after_id, ids_asked) values (v_shelter, 'x', 3);
  perform record_drive_link_check(v_shelter, 3, 0, '[]');
  select count(*) into v_n from drive_link_progress where shelter_id = v_shelter;
  if v_n <> 0 then raise exception 'HARNESS FAIL: finishing left the progress row'; end if;
  reset role;

  set local role authenticated;
  begin
    perform count(*) from drive_link_progress;
    raise exception 'HARNESS FAIL: a login read the progress';
  exception when insufficient_privilege then null; end;
  begin
    perform drive_ids_slice(v_shelter, '', 1);
    raise exception 'HARNESS FAIL: a login ran the slice';
  exception when insufficient_privilege then null; end;
  reset role;

  raise exception 'HARNESS PASS: % ids in % slices of 7', v_all, v_rounds;
end $$;
rollback;
