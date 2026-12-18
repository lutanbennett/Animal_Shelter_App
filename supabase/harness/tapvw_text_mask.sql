-- #tapvw t2 (0571): public_resident_cards hides bio/temperament/translations unless text_approval = 'public_ok'. Rolls back.
-- Run: node scripts/run-harness.mjs supabase/harness/tapvw_text_mask.sql   (passes by raising 'HARNESS OK tapvw text mask')
begin;
do $$
declare u uuid; a uuid; ra uuid; rb uuid; rc uuid; b1 text; b2 text; b3 text; n int;
begin
  select id into u from auth.users where email is not null order by created_at limit 1;
  insert into public.product_admins (user_id) values (u) on conflict do nothing;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal2')::text, true);
  a := public.product_admin_create_shelter('zz-tapvw-a', 'ZZ tapvw A');
  reset role;
  insert into public.residents (shelter_id, name, species, bio, text_approval) values (a, 'ZZ priv', 'dog', 'secret bio', 'private_only') returning id into ra;
  insert into public.residents (shelter_id, name, species, bio, text_approval) values (a, 'ZZ ok', 'dog', 'public bio', 'public_ok') returning id into rb;
  insert into public.residents (shelter_id, name, species, bio, text_approval) values (a, 'ZZ none', 'dog', 'unset bio', null) returning id into rc;
  -- anon on that shelter's site (claims role=anon, so the per-shelter policy is really tested)
  set local role anon;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  select bio into b1 from public.public_resident_cards where id = ra;
  select bio into b2 from public.public_resident_cards where id = rb;
  select bio into b3 from public.public_resident_cards where id = rc;
  select count(*) into n from public.public_resident_cards where id in (ra, rb, rc);
  reset role;
  if n <> 3 then raise exception 'cards should still list all 3 residents, got %', n; end if;
  if b1 is not null then raise exception 'private_only bio leaked: %', b1; end if;
  if b3 is not null then raise exception 'unapproved bio leaked: %', b3; end if;
  if b2 is distinct from 'public bio' then raise exception 'public_ok bio missing: %', b2; end if;
  raise exception 'HARNESS OK tapvw text mask';
end $$;
rollback;
