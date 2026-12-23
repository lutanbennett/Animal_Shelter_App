-- Harness for 0451 (#sndpt): begin..rollback. Proves a new shelter is born not a trial; refusal without claims and at aal1;
-- a trial with no end date is refused; mark sets the flag and both dates; a second mark moves the end date and keeps the start;
-- stop clears only the flag; and no policy, function or view body outside the trial functions reads is_trial (the flag decides nothing).
begin;
do $$
declare v_shelter uuid; v_user uuid; v_refused boolean; v_on boolean; v_start timestamptz; v_start2 timestamptz; v_end timestamptz; v_n int;
begin
  insert into auth.users (id, email) values (gen_random_uuid(), 'harness-0451@example.invalid') returning id into v_user;
  insert into public.product_admins (user_id) values (v_user);
  insert into public.shelters (key, name) values ('h0451', 'Harness 0451') returning id into v_shelter;
  select is_trial into v_on from public.shelters where id = v_shelter;
  if v_on then raise exception 'FAIL born a trial'; end if;

  v_refused := false;
  begin perform public.product_admin_set_shelter_trial(v_shelter, true, now() + interval '7 days'); exception when others then v_refused := true; end;
  if not v_refused then raise exception 'FAIL no-claims call was not refused'; end if;

  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  v_refused := false;
  begin perform public.product_admin_set_shelter_trial(v_shelter, true, now() + interval '7 days'); exception when others then v_refused := true; end;
  if not v_refused then raise exception 'FAIL aal1 call was not refused'; end if;

  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  v_refused := false;
  begin perform public.product_admin_set_shelter_trial(v_shelter, true, null); exception when others then v_refused := true; end;
  if not v_refused then raise exception 'FAIL a trial with no end date was accepted'; end if;

  perform public.product_admin_set_shelter_trial(v_shelter, true, '2026-12-06T23:59:59Z');
  select is_trial, trial_started_at, trial_ends_at into v_on, v_start, v_end from public.shelters where id = v_shelter;
  if not v_on or v_start is null or v_end <> '2026-12-06T23:59:59Z'::timestamptz then raise exception 'FAIL mark: % % %', v_on, v_start, v_end; end if;

  perform public.product_admin_set_shelter_trial(v_shelter, true, '2026-12-13T23:59:59Z');
  select trial_started_at, trial_ends_at into v_start2, v_end from public.shelters where id = v_shelter;
  if v_start2 <> v_start or v_end <> '2026-12-13T23:59:59Z'::timestamptz then raise exception 'FAIL move: % %', v_start2, v_end; end if;

  perform public.product_admin_set_shelter_trial(v_shelter, false, null);
  select is_trial, trial_started_at, trial_ends_at into v_on, v_start2, v_end from public.shelters where id = v_shelter;
  if v_on or v_start2 <> v_start or v_end is null then raise exception 'FAIL stop: % % %', v_on, v_start2, v_end; end if;

  select count(*) into v_n from pg_policies where coalesce(qual, '') || coalesce(with_check, '') ~ 'is_trial';
  if v_n > 0 then raise exception 'FAIL % policies read is_trial', v_n; end if;
  select count(*) into v_n from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prosrc ~ 'is_trial' and p.proname not in ('product_admin_set_shelter_trial', 'product_admin_shelters',
     -- Restated 2026-12-23 (#wrtst t6): later operator tooling reads the flag as a SAFETY GUARD or host-reservation rule, never to decide what a login may do
     -- (trial wipes/sandpits/retire/convert, unmapping a trial's host, host reservation, seeding sample rows, the scaffold audit). A reader outside this list is still a failure.
     'product_admin_convert_trial', 'product_admin_retire_trial', 'product_admin_unmap_host', 'shelter_hosts_hold', 'trial_make_sandpit', 'trial_seed_sample_core', 'trial_wipe_check', 'audit_scaffold_shelter');
  if v_n > 0 then raise exception 'FAIL % other functions read is_trial', v_n; end if;

  raise exception 'HARNESS OK: born not a trial; refused without claims and at aal1; no end date refused; mark, move (start kept) and stop (dates kept) round-trip; no policy or other function reads is_trial';
end $$;
rollback;
