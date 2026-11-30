-- Harness for 0455_shelter_sign_in_providers.sql (#prvpk schema half). Run: node scripts/run-harness.mjs <this file>
-- begin … rollback: nothing is kept. Success is the exception it raises at the end.
--
-- PROVES NOTHING ABOUT ANON OR ANY LOGIN: it sets no request.jwt.claims, so it runs as the Management API's owner role and every
-- per-shelter policy stands aside (docs/decisions/2026-11-22-scoping-harness-claims.md). It proves the column's SHAPE only: every
-- existing shelter reads null (= "everything the environment offers", a rule the READER must keep; the database cannot), an empty
-- or junk choice is refused, and a real choice is accepted.
begin;
do $$
declare
  v_shelter uuid;
  v_total int;
  v_null int;
  v_refused boolean;
  v_bad text[];
begin
  select count(*), count(*) filter (where sign_in_providers is null) into v_total, v_null from public.shelters;
  if v_total = 0 then raise exception 'HARNESS: no shelters on dev to test against'; end if;
  if v_null <> v_total then raise exception 'HARNESS FAIL: % of % shelters already have a value; existing shelters must be untouched', v_total - v_null, v_total; end if;

  select id into v_shelter from public.shelters order by created_at nulls last limit 1;

  -- Refused: empty, a null element, a name outside the allow-list, a mix of good and bad.
  for v_bad in select unnest from (values ('{}'::text[]), ('{NULL}'::text[]), ('{google,NULL}'::text[]), ('{gogle}'::text[]), ('{microsoft}'::text[]), ('{google,github}'::text[])) as t(unnest) loop
    v_refused := false;
    begin
      update public.shelters set sign_in_providers = v_bad where id = v_shelter;
    exception when check_violation then v_refused := true;
    end;
    if not v_refused then raise exception 'HARNESS FAIL: % was accepted; it must be refused', v_bad; end if;
  end loop;

  -- Accepted: each real choice, and back to null.
  update public.shelters set sign_in_providers = '{google}' where id = v_shelter;
  update public.shelters set sign_in_providers = '{azure}' where id = v_shelter;
  update public.shelters set sign_in_providers = '{google,azure}' where id = v_shelter;
  update public.shelters set sign_in_providers = null where id = v_shelter;

  raise exception 'HARNESS OK: % shelters all null (untouched); {}, {NULL}, {google,NULL}, {gogle}, {microsoft}, {google,github} refused; {google}, {azure}, {google,azure}, null accepted', v_total;
end;
$$;
rollback;
