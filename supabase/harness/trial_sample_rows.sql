-- Harness for 0452 (#sndpt): begin..rollback. Proves no login can reach the sample registry (no table right for anon or
-- authenticated, RLS on, no policy), and that no policy, function or view reads the registry or trial_notice_sent_for: both
-- are read only by the operator scripts and the Worker's service key, so neither can decide what anyone may do.
begin;
do $$
declare v_n int; names text;
begin
  if has_table_privilege('anon', 'public.trial_sample_rows', 'select') or has_table_privilege('authenticated', 'public.trial_sample_rows', 'select')
     or has_table_privilege('authenticated', 'public.trial_sample_rows', 'insert') or has_table_privilege('authenticated', 'public.trial_sample_rows', 'delete') then
    raise exception 'FAIL a login holds a right on trial_sample_rows';
  end if;
  if not (select relrowsecurity from pg_class where oid = 'public.trial_sample_rows'::regclass) then raise exception 'FAIL RLS is off on trial_sample_rows'; end if;
  select count(*) into v_n from pg_policy where polrelid = 'public.trial_sample_rows'::regclass;
  if v_n <> 0 then raise exception 'FAIL trial_sample_rows has % policy(ies); it should have none', v_n; end if;

  select count(*) into v_n from pg_policy p
   where pg_get_expr(p.polqual, p.polrelid) ~ '(trial_sample_rows|trial_notice_sent_for)'
      or pg_get_expr(p.polwithcheck, p.polrelid) ~ '(trial_sample_rows|trial_notice_sent_for)';
  if v_n <> 0 then raise exception 'FAIL % policy(ies) read the registry or the notice date', v_n; end if;
  -- Restated 2026-12-23 (#wrtst t6): since 0485 (#noscr, docs/decisions/2026-12-05-trial-sample-wipe-press.md) the wipe routines read the
  -- registry on purpose. So: exactly these functions read it, none is open to anon, and the two a login may execute refuse a login holding nothing.
  select string_agg(f.proname, ',' order by f.proname) into names from pg_proc f where f.pronamespace = 'public'::regnamespace and f.prosrc ~ '(trial_sample_rows|trial_notice_sent_for)';
  if names <> 'product_admin_wipe_trial_sample,trial_seed_sample_core,trial_wipe_check,trial_wipe_doomed,trial_wipe_kept_tables' then raise exception 'FAIL the set of functions reading the registry changed: %', names; end if;
  if exists (select 1 from pg_proc f where f.pronamespace = 'public'::regnamespace and f.prosrc ~ '(trial_sample_rows|trial_notice_sent_for)' and has_function_privilege('anon', f.oid, 'execute')) then raise exception 'FAIL anon can run a function that reads the registry'; end if;
  select string_agg(f.proname, ',' order by f.proname) into names from pg_proc f where f.pronamespace = 'public'::regnamespace and f.prosrc ~ '(trial_sample_rows|trial_notice_sent_for)' and has_function_privilege('authenticated', f.oid, 'execute');
  if names <> 'product_admin_wipe_trial_sample,trial_wipe_kept_tables' then raise exception 'FAIL logins can run: %', names; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid()::text, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  set local role authenticated;
  begin
    perform public.product_admin_wipe_trial_sample(gen_random_uuid(), 0);
    reset role;
    raise exception 'FAIL a login holding nothing ran the wipe press';
  exception when others then
    reset role;
    if sqlerrm like 'FAIL%' then raise; end if;
  end;
  select count(*) into v_n from pg_views v where v.schemaname = 'public' and v.definition ~ '(trial_sample_rows|trial_notice_sent_for)';
  if v_n <> 0 then raise exception 'FAIL % view(s) read the registry or the notice date', v_n; end if;
  raise exception 'HARNESS OK: no login reaches trial_sample_rows; no policy or view reads it; only the five known wipe routines do, anon runs none, a login holding nothing is refused';
end $$;
rollback;
