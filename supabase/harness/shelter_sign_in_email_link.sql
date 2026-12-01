-- 0461: proves the widened shelters_sign_in_providers_check. Runs in begin … rollback, keeps nothing.
-- Proves the constraint only; no policy or claim is involved (the column is service-role only, 0382).
begin;
do $$
declare s uuid; ok int := 0;
begin
  select id into s from shelters limit 1;
  update shelters set sign_in_providers = '{google,email}' where id = s; ok := ok + 1;
  update shelters set sign_in_providers = '{azure,email}' where id = s; ok := ok + 1;
  update shelters set sign_in_providers = null where id = s; ok := ok + 1;
  begin update shelters set sign_in_providers = '{email}' where id = s; raise exception 'FAIL: {email} alone accepted';
  exception when check_violation then ok := ok + 1; end;
  begin update shelters set sign_in_providers = '{}' where id = s; raise exception 'FAIL: {} accepted';
  exception when check_violation then ok := ok + 1; end;
  begin update shelters set sign_in_providers = '{google,mail}' where id = s; raise exception 'FAIL: unknown name accepted';
  exception when check_violation then ok := ok + 1; end;
  raise exception 'HARNESS PASS: % of 6 cases', ok;
end $$;
rollback;
