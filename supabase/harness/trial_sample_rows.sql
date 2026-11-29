-- Harness for 0452 (#sndpt): begin..rollback. Proves no login can reach the sample registry (no table right for anon or
-- authenticated, RLS on, no policy), and that no policy, function or view reads the registry or trial_notice_sent_for: both
-- are read only by the operator scripts and the Worker's service key, so neither can decide what anyone may do.
begin;
do $$
declare v_n int;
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
  select count(*) into v_n from pg_proc f where f.pronamespace = 'public'::regnamespace and f.prosrc ~ '(trial_sample_rows|trial_notice_sent_for)';
  if v_n <> 0 then raise exception 'FAIL % function(s) read the registry or the notice date', v_n; end if;
  select count(*) into v_n from pg_views v where v.schemaname = 'public' and v.definition ~ '(trial_sample_rows|trial_notice_sent_for)';
  if v_n <> 0 then raise exception 'FAIL % view(s) read the registry or the notice date', v_n; end if;
  raise exception 'HARNESS OK: no login reaches trial_sample_rows; no policy, function or view reads it or trial_notice_sent_for';
end $$;
rollback;
