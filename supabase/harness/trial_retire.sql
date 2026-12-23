-- Harness for 0453 (#sndpt): begin..rollback. Proves: retire and convert refuse with no claims and at aal1, and refuse a shelter that
-- is not a trial; RETIRE archives the old sandpit (every row kept, is_trial kept, no address left) and makes a fresh trial-<n> with
-- an Admin role, the defaults and the flag, holding the old address with its attach flag and primary mark; a retired sandpit cannot
-- be retired twice; CONVERT clears the flag (the converted shelter keeps its address and is not archived) and makes the next
-- trial-<n> holding trial-<n>.<same domain>, marked attach_to_worker. Nothing here grants anything: no function body outside the
-- trial functions reads is_trial (re-checked last). Both presses are called as an authenticated login from a request naming no shelter, as
-- the console makes them: run as the database owner no policy applies, which is how 0453 shipped a retire that moved no address (0454).
begin;
do $$
declare v_user uuid; v_k text; v_ck text; v_hi text; v_old uuid; v_new uuid; v_conv uuid; v_n int; v_refused boolean; r record; v_res uuid;
begin
  insert into auth.users (id, email) values (gen_random_uuid(), 'harness-0453@example.invalid') returning id into v_user;
  insert into public.product_admins (user_id) values (v_user);
  -- A sandpit with an address and one content row of the customer's.
  select coalesce(max((substring(key from '^trial-([0-9]+)$'))::int), 0) + 1 into v_n from public.shelters where key ~ '^trial-[0-9]+$';
  insert into public.shelters (key, name, is_trial, trial_ends_at) values ('trial-' || v_n, 'Harness sandpit', true, now()) returning id into v_old;
  insert into public.shelter_hosts (host, shelter_id, attach_to_worker) values ('trial-' || v_n || '.harness.invalid', v_old, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', v_old::text)::text, true);
  insert into public.residents (name, species, shelter_id) values ('Harness Dog', 'Dog', v_old) returning id into v_res;

  v_refused := false;
  begin perform public.product_admin_retire_trial(v_old); exception when others then v_refused := true; end;
  if not v_refused then raise exception 'FAIL retire with no claims was not refused'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  v_refused := false;
  begin perform public.product_admin_retire_trial(v_old); exception when others then v_refused := true; end;
  if not v_refused then raise exception 'FAIL retire at aal1 was not refused'; end if;
  v_refused := false;
  begin perform public.product_admin_convert_trial(v_old); exception when others then v_refused := true; end;
  if not v_refused then raise exception 'FAIL convert at aal1 was not refused'; end if;

  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  v_refused := false;
  begin perform public.product_admin_retire_trial((select id from public.shelters where not is_trial and archived_at is null limit 1)); exception when others then v_refused := true; end;
  if not v_refused then raise exception 'FAIL retire of a non-trial shelter was not refused'; end if;

  -- RETIRE
  -- Called as the console calls it (0454): as an authenticated login, from a request naming NO shelter, so the policies apply.
  perform set_config('request.headers', '', true);
  execute 'set local role authenticated';
  v_new := public.product_admin_retire_trial(v_old);
  execute 'reset role';
  select * into r from public.shelters where id = v_old;
  if r.archived_at is null then raise exception 'FAIL old sandpit not archived'; end if;
  if not r.is_trial then raise exception 'FAIL old sandpit lost its is_trial history'; end if;
  perform set_config('request.headers', json_build_object('x-shelter-id', v_old::text)::text, true);
  if not exists (select 1 from public.residents where id = v_res) then raise exception 'FAIL retire deleted a row'; end if;
  if exists (select 1 from public.shelter_hosts where shelter_id = v_old) then raise exception 'FAIL old sandpit still has an address'; end if;
  select * into r from public.shelters where id = v_new;
  if r.key !~ '^trial-[0-9]+$' or substring(r.key from 7)::int <= v_n or not r.is_trial or r.archived_at is not null or r.trial_ends_at is not null then
    raise exception 'FAIL fresh sandpit wrong: key % trial % archived % ends %', r.key, r.is_trial, r.archived_at, r.trial_ends_at;
  end if;
  perform set_config('request.headers', json_build_object('x-shelter-id', v_new::text)::text, true);
  if not exists (select 1 from public.roles where shelter_id = v_new and is_admin) then raise exception 'FAIL fresh sandpit has no Admin role'; end if;
  if not exists (select 1 from public.site_pages where shelter_id = v_new) then raise exception 'FAIL fresh sandpit has no defaults'; end if;
  if not exists (select 1 from public.shelter_hosts where shelter_id = v_new and host = 'trial-' || v_n || '.harness.invalid' and attach_to_worker and is_primary) then
    raise exception 'FAIL address did not move with its attach flag and primary mark';
  end if;
  if exists (select 1 from public.residents where shelter_id = v_new) then raise exception 'FAIL fresh sandpit is not empty'; end if;
  v_refused := false;
  begin perform public.product_admin_retire_trial(v_old); exception when others then v_refused := true; end;
  if not v_refused then raise exception 'FAIL an archived sandpit was retired twice'; end if;

  -- CONVERT the fresh one
  perform set_config('request.headers', '', true);
  execute 'set local role authenticated';
  v_conv := public.product_admin_convert_trial(v_new);
  execute 'reset role';
  select * into r from public.shelters where id = v_new;
  if r.is_trial or r.archived_at is not null then raise exception 'FAIL converted shelter: trial % archived %', r.is_trial, r.archived_at; end if;
  if not exists (select 1 from public.shelter_hosts where shelter_id = v_new) then raise exception 'FAIL converted shelter lost its address'; end if;
  select * into r from public.shelters where id = v_conv;
  if r.key !~ '^trial-[0-9]+$' or r.key = (select key from public.shelters where id = v_new) or not r.is_trial then raise exception 'FAIL replacement wrong: key % trial %', r.key, r.is_trial; end if;
  perform set_config('request.headers', json_build_object('x-shelter-id', v_conv::text)::text, true);
  if not exists (select 1 from public.shelter_hosts where shelter_id = v_conv and host = r.key || '.harness.invalid' and attach_to_worker) then
    raise exception 'FAIL replacement has no trial address marked to attach';
  end if;
  if not exists (select 1 from public.roles where shelter_id = v_conv and is_admin) then raise exception 'FAIL replacement has no Admin role'; end if;

  -- 0472 (#cvkey): RENAME. Refuses a bad, taken or reserved key; renames at aal2; never hands a renamed trial's number out again.
  select key into v_ck from public.shelters where id = v_conv;
  perform set_config('request.headers', '', true);
  execute 'set local role authenticated';
  foreach v_k in array array['Bad Key', 'a--b', '-x', 'lanna', v_ck] loop
    v_refused := false;
    begin perform public.product_admin_set_shelter_key(v_new, v_k); exception when others then v_refused := true; end;
    if not v_refused then raise exception 'FAIL key % was accepted', v_k; end if;
  end loop;
  perform public.product_admin_set_shelter_key(v_new, 'harness-renamed');
  execute 'reset role';
  if (select key from public.shelters where id = v_new) <> 'harness-renamed' then raise exception 'FAIL rename did not take'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  v_refused := false;
  begin perform public.product_admin_set_shelter_key(v_conv, 'harness-aal1'); exception when others then v_refused := true; end;
  if not v_refused then raise exception 'FAIL rename at aal1 was not refused'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  -- Rename the HIGHEST trial key away: the next sandpit must not be that number again.
  select key into v_hi from public.shelters where key ~ '^trial-[0-9]+$' order by substring(key from 7)::int desc limit 1;
  perform public.product_admin_set_shelter_key((select id from public.shelters where key = v_hi), 'harness-moved-away');
  v_res := public.trial_make_sandpit();
  if (select key from public.shelters where id = v_res) = v_hi then raise exception 'FAIL % was handed out again after a rename', v_hi; end if;
  -- CONVERT WITH A NEW KEY: a bad key stops the whole conversion; a good one renames and converts together.
  select id into v_conv from public.shelters where key = 'harness-renamed';
  v_refused := false;
  begin perform public.product_admin_convert_trial(v_res, 'Bad Key'); exception when others then v_refused := true; end;
  if not v_refused or not (select is_trial from public.shelters where id = v_res) then raise exception 'FAIL a bad key did not stop the conversion'; end if;
  perform public.product_admin_convert_trial(v_res, 'harness-real');
  select * into r from public.shelters where id = v_res;
  if r.key <> 'harness-real' or r.is_trial then raise exception 'FAIL convert with key: key % trial %', r.key, r.is_trial; end if;

  -- The flag still decides nothing.
  select count(*) into v_n from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosrc ~ 'is_trial'
     and p.proname not in ('product_admin_set_shelter_trial', 'product_admin_shelters', 'trial_make_sandpit', 'product_admin_retire_trial', 'product_admin_convert_trial', 'product_admin_set_shelter_key', 'audit_scaffold_shelter', 'trial_seed_sample_core',
     -- Restated 2026-12-23 (#wrtst t6): unmapping a trial's host, host reservation and the wipe guard read the flag as operator safety rules, not as access
     'product_admin_unmap_host', 'shelter_hosts_hold', 'trial_wipe_check');  -- the last two postdate this harness: seeding, not access
  if v_n > 0 then raise exception 'FAIL % other function(s) read is_trial', v_n; end if;
  if exists (select 1 from pg_policies where schemaname = 'public' and (coalesce(qual, '') ~ 'is_trial' or coalesce(with_check, '') ~ 'is_trial')) then
    raise exception 'FAIL a policy reads is_trial';
  end if;
  raise exception 'HARNESS OK (rolled back) converted row: key=% is_trial=% display_name=% short_name=%', r.key, r.is_trial, r.display_name, r.short_name;
end $$;
rollback;
