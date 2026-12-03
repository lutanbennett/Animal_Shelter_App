-- Rollback harness for 0475 (one-time handoff token). Dev only.
-- Scoping: sets no request.jwt.claims except where it tests refusal, so is_trusted_caller() is true elsewhere; it proves NOTHING about
-- shelter scoping as anon (CLAUDE.md, migrations). It proves: single use, expiry, wrong shelter, role gone, no grant to logins.
--   node scripts/run-harness.mjs supabase/harness/0475_handoff_harness.sql
-- Success is the HARNESS-OK message, raised on purpose so nothing commits.
begin;
do $h$
declare
  u uuid; a uuid; b uuid; r record; h1 text := repeat('a', 64); h2 text := repeat('b', 64); h3 text := repeat('c', 64); h4 text := repeat('d', 64);
  n int; refused boolean;
begin
  select ur.user_id, ur.shelter_id into u, a from public.user_roles ur where ur.shelter_id is not null limit 1;
  if u is null then raise exception 'HARNESS-SETUP: no user_roles row on dev'; end if;
  insert into public.shelters (key, name) values ('hx-handoff-b', 'Harness B') returning id into b;
  insert into public.shelter_hosts (host, shelter_id) values ('hx-a.example.invalid', a), ('hx-b.example.invalid', b);

  -- mint refused where the login has no role (shelter b), accepted at a
  begin perform public.handoff_mint(u, b, h1); raise exception 'FAIL: minted without a role'; exception when others then if sqlerrm <> 'no_role' then raise; end if; end;
  perform public.handoff_mint(u, a, h1);

  -- wrong shelter: presented on b's host, refused AND burned
  select * into r from public.handoff_redeem(h1, 'hx-b.example.invalid');
  if r.outcome <> 'wrong_shelter' or r.user_id is not null then raise exception 'FAIL wrong shelter: %', r.outcome; end if;
  select * into r from public.handoff_redeem(h1, 'hx-a.example.invalid');
  if r.outcome <> 'used' then raise exception 'FAIL burned after wrong host: %', r.outcome; end if;

  -- single use: first ok, second used, record survives
  perform public.handoff_mint(u, a, h2);
  select * into r from public.handoff_redeem(h2, 'hx-a.example.invalid');
  if r.outcome <> 'ok' or r.user_id <> u or r.shelter_id <> a then raise exception 'FAIL first redeem: %', r.outcome; end if;
  select * into r from public.handoff_redeem(h2, 'hx-a.example.invalid');
  if r.outcome <> 'used' or r.user_id is not null then raise exception 'FAIL second redeem: %', r.outcome; end if;
  if (select used_at from public.front_door_handoffs where token_hash = h2) is null then raise exception 'FAIL use not recorded'; end if;

  -- expired
  perform public.handoff_mint(u, a, h3, 5);
  update public.front_door_handoffs set created_at = now() - interval '10 seconds', expires_at = now() - interval '5 seconds' where token_hash = h3;
  select * into r from public.handoff_redeem(h3, 'hx-a.example.invalid');
  if r.outcome <> 'expired' then raise exception 'FAIL expired: %', r.outcome; end if;

  -- role gone between mint and exchange
  perform public.handoff_mint(u, a, h4);
  delete from public.user_roles where user_id = u and shelter_id = a;
  select * into r from public.handoff_redeem(h4, 'hx-a.example.invalid');
  if r.outcome <> 'role_gone' or r.user_id is not null then raise exception 'FAIL role gone: %', r.outcome; end if;

  -- unknown token, bad lifetime
  select * into r from public.handoff_redeem(repeat('e', 64), 'hx-a.example.invalid');
  if r.outcome <> 'unknown' then raise exception 'FAIL unknown: %', r.outcome; end if;
  begin perform public.handoff_mint(u, a, repeat('f', 64), 600); raise exception 'FAIL: long ttl accepted'; exception when others then if sqlerrm <> 'bad_ttl' then raise; end if; end;

  -- a login (authenticated) holds no grant on the table or the functions
  refused := false;
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
    set local role authenticated;
    perform count(*) from public.front_door_handoffs;
  exception when insufficient_privilege then refused := true; end;
  reset role;
  if not refused then raise exception 'FAIL: authenticated can read the table'; end if;
  refused := false;
  begin
    set local role authenticated;
    perform public.handoff_redeem(h1, 'x');
  exception when insufficient_privilege then refused := true; end;
  reset role;
  if not refused then raise exception 'FAIL: authenticated can run redeem'; end if;

  raise exception 'HARNESS-OK: single use, expiry, wrong shelter, role gone, no login grant all proven';
end $h$;
rollback;
