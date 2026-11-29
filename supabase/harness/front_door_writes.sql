-- #pfwrt / 0450: a login can save on the product front door (no shelter in context), and the 0392 per-shelter scope survives.
-- Runs as a REAL signed-in caller: request.jwt.claims carries role=authenticated and `set local role authenticated`, so
-- is_trusted_caller() is FALSE and every shelter_scope_* policy applies (a harness sending no claims proves nothing;
-- docs/decisions/2026-11-22-scoping-harness-claims.md). begin ... rollback: nothing is kept.
-- Usage: node scripts/run-harness.mjs supabase/harness/front_door_writes.sql  (success is the final 'ALL PASS' exception)
begin;
do $$
declare
  v_lanna  uuid := (select id from public.shelters where key = 'lanna');
  v_other  uuid := (select id from public.shelters where key = 'test-shelter-2');
  v_admin  uuid;   -- live Admin on lanna
  v_elsew  uuid;   -- live role with a card on test-shelter-2 and NO role on lanna
  n int; b boolean; j jsonb;
  procedure_note text := '';
begin
  if v_lanna is null or v_other is null then raise exception 'fixture: shelters lanna and test-shelter-2 are needed'; end if;
  select ur.user_id into v_admin from public.user_roles ur join public.roles r on r.id = ur.role_id
   where r.is_admin and ur.shelter_id = v_lanna and ur.archived_at is null and public.role_row_live(ur.starts_on, ur.ends_on) limit 1;
  select ur.user_id into v_elsew from public.user_roles ur join public.roles r on r.id = ur.role_id
   where ur.shelter_id = v_other and ur.archived_at is null and public.role_row_live(ur.starts_on, ur.ends_on)
     and (r.is_admin or exists (select 1 from public.role_permissions rp where rp.role_id = r.id))
     and not exists (select 1 from public.user_roles x where x.user_id = ur.user_id and x.shelter_id = v_lanna) limit 1;
  if v_admin is null or v_elsew is null then raise exception 'fixture: need a lanna Admin and a test-shelter-2-only login'; end if;

  set local role authenticated;

  -- 1. THE FAULT: the lanna Admin on the front door (no shelter header).
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  perform set_config('request.headers', '{}', true);
  if public.is_trusted_caller() then raise exception 'harness broken: caller reads as trusted'; end if;
  if not public.holds_app_role() then raise exception '1 FAIL: holds_app_role() false on the front door'; end if;
  j := public.claim_write_request(gen_random_uuid(), 'harness.frontDoor');
  if j ->> 'status' <> 'claimed' then raise exception '1 FAIL: claim_write_request returned %', j; end if;

  -- 2. No shelter still sees NO rows, and shelter-scoped answers stay false.
  select count(*) into n from public.user_roles; if n <> 0 then raise exception '2 FAIL: % user_roles rows with no shelter', n; end if;
  select count(*) into n from public.roles;      if n <> 0 then raise exception '2 FAIL: % roles rows with no shelter', n; end if;
  select count(*) into n from public.residents;  if n <> 0 then raise exception '2 FAIL: % residents with no shelter', n; end if;
  if public.is_admin() then raise exception '2 FAIL: is_admin() true with no shelter'; end if;

  -- 3. On lanna, only lanna rows are visible (0392 survives).
  perform set_config('request.headers', json_build_object('x-shelter-id', v_lanna)::text, true);
  if not public.holds_app_role() then raise exception '3 FAIL: holds_app_role() false on own shelter'; end if;
  select count(*) into n from public.user_roles where shelter_id is distinct from v_lanna; if n <> 0 then raise exception '3 FAIL: % foreign user_roles', n; end if;
  select count(*) into n from public.roles      where shelter_id is distinct from v_lanna; if n <> 0 then raise exception '3 FAIL: % foreign roles', n; end if;
  select count(*) into n from public.residents  where shelter_id is distinct from v_lanna; if n <> 0 then raise exception '3 FAIL: % foreign residents', n; end if;
  select count(*) into n from public.residents; if n = 0 then raise exception '3 FAIL: lanna residents invisible (proof would be vacuous)'; end if;

  -- 4. With a shelter in context the answer is still PER SHELTER: the lanna Admin on test-shelter-2 is not in the app there,
  --    and a test-shelter-2-only login is not in the app on lanna.
  perform set_config('request.headers', json_build_object('x-shelter-id', v_other)::text, true);
  if public.holds_app_role() then raise exception '4 FAIL: lanna Admin holds_app_role() on test-shelter-2'; end if;
  select count(*) into n from public.residents where shelter_id is distinct from v_other; if n <> 0 then raise exception '4 FAIL: % foreign residents on test-shelter-2', n; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', v_elsew, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', v_lanna)::text, true);
  if public.holds_app_role() then raise exception '4 FAIL: test-shelter-2 login holds_app_role() on lanna'; end if;
  select count(*) into n from public.user_roles; if n <> 0 then raise exception '4 FAIL: test-shelter-2 login sees % lanna user_roles', n; end if;

  -- 5. The helper is not callable by a signed-in login directly.
  begin
    b := private.holds_any_app_role();
    raise exception '5 FAIL: authenticated can call private.holds_any_app_role()';
  exception when insufficient_privilege then null;
  end;

  raise exception 'ALL PASS: front door claims a write; no-shelter sees 0 rows; lanna sees only lanna; per-shelter answer unchanged; helper not callable';
end $$;
rollback;
