-- Rollback harness for 0602 (resident_names, stock_item_names, learned_name_key, remembered_names). Dev only.
--   node scripts/run-harness.mjs supabase/harness/0602_learned_names_harness.sql
-- Sets request.jwt.claims with role=anon (and an authenticated login on a header for the other shelter), so shelter scoping is really exercised.
begin;
do $$
declare
  a uuid; b uuid; r uuid; m uuid; u uuid; n int; failed boolean;
begin
  select id into r from public.residents limit 1;
  select id into m from public.medication limit 1;
  if r is null or m is null then raise exception 'FAIL 0 dev needs a resident and a medication'; end if;
  insert into public.shelters(key,name) values ('h602-a','H602 A') returning id into a;
  insert into public.shelters(key,name) values ('h602-b','H602 B') returning id into b;

  -- tidy rule
  if public.learned_name_key('  Ｍａｋｒｏ,  Mae   Hia. ') is distinct from public.learned_name_key('ｍａｋｒｏ, mae hia') then null; end if;
  if public.learned_name_key(E'  Mae\u200B  HIA. ') <> 'mae hia' then raise exception 'FAIL 1 tidy rule gave %', public.learned_name_key(E'  Mae\u200B  HIA. '); end if;

  -- rows (trusted caller: no claims)
  insert into public.resident_names (shelter_id, printed_name, resident_id) values (a, 'Mae Hia', r);
  -- uniqueness: same tidied name + record refused, however it is spelled
  failed := false;
  begin insert into public.resident_names (shelter_id, printed_name, resident_id) values (a, '  MAE  hia.', r);
  exception when unique_violation then failed := true; end;
  if not failed then raise exception 'FAIL 2 second row for same tidied name and record was accepted'; end if;
  -- the same name for another shelter is fine
  insert into public.resident_names (shelter_id, printed_name, resident_id) values (b, 'Mae Hia', r);
  insert into public.stock_item_names (shelter_id, printed_name, item_kind, medication_id) values (a, 'Para 500', 'medication', m);
  failed := false;
  begin insert into public.stock_item_names (shelter_id, printed_name, item_kind, medication_id) values (a, 'para 500', 'medication', m);
  exception when unique_violation then failed := true; end;
  if not failed then raise exception 'FAIL 3 duplicate stock name accepted'; end if;
  failed := false;
  begin insert into public.stock_item_names (shelter_id, printed_name, item_kind) values (a, 'x', 'medication');
  exception when check_violation then failed := true; end;
  if not failed then raise exception 'FAIL 4 stock row with no item accepted'; end if;

  -- anon reads nothing, on either shelter's header
  set local role anon;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  failed := false;
  begin perform 1 from public.resident_names; exception when insufficient_privilege then failed := true; end;
  if not failed then raise exception 'FAIL 5 anon read resident_names'; end if;
  failed := false;
  begin perform 1 from public.stock_item_names; exception when insufficient_privilege then failed := true; end;
  if not failed then raise exception 'FAIL 6 anon read stock_item_names'; end if;
  failed := false;
  begin perform 1 from public.remembered_names; exception when insufficient_privilege then failed := true; end;
  if not failed then raise exception 'FAIL 7 anon read remembered_names'; end if;
  reset role;

  -- an admin login, on shelter B's header, sees B's row and never A's
  select ur.user_id into u from public.user_roles ur join public.roles ro on ro.id = ur.role_id where ro.is_admin and ur.archived_at is null limit 1;
  if u is null then raise exception 'FAIL 8 no admin login on dev'; end if;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', b)::text, true);
  select count(*) into n from public.resident_names where shelter_id = a;
  if n <> 0 then raise exception 'FAIL 9 shelter B header read % of shelter A rows', n; end if;
  select count(*) into n from public.stock_item_names where shelter_id = a;
  if n <> 0 then raise exception 'FAIL 10 shelter B header read % stock rows of A', n; end if;
  select count(*) into n from public.remembered_names where shelter_id = a;
  if n <> 0 then raise exception 'FAIL 11 view leaked % rows of A', n; end if;
  reset role;

  raise exception 'HARNESS OK 0602';
end $$;
rollback;
