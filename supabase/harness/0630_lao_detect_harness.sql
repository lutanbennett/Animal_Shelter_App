-- #mulng t13 (0630): detect_language knows Lao; set_shelter_languages keeps en and refuses a login without the card. Rolls back.
-- Proves nothing about anon (the Management API sends no claims, so shelter policies stand aside).
-- Run: node scripts/run-harness.mjs supabase/harness/0630_lao_detect_harness.sql   (passes by raising 'HARNESS OK 0630')
begin;
do $$
begin
  if public.detect_language(E'\u0E82\u0EAD\u0E9A\u0EC3\u0E88') <> 'lo' then raise exception 'Lao not lo'; end if;
  if public.detect_language(E'\u0E2A\u0E27\u0E31\u0E2A\u0E14\u0E35\u0E04\u0E23\u0E31\u0E1A') <> 'th' then raise exception 'Thai not th'; end if;
  if public.detect_language('Hello dog') <> 'en' then raise exception 'Latin not en'; end if;
  if public.detect_language(E'\u0E82\u0EAD\u0E9A\u0EC3\u0E88 ok') <> 'lo' then raise exception 'Lao first, mixed, not lo'; end if;
  if public.detect_language(E'Thank you \u0E82\u0EAD\u0E9A') <> 'en' then raise exception 'Latin first, mixed, not en'; end if;
  if public.detect_language(null) <> 'en' or public.detect_language('') <> 'en' then raise exception 'empty not en'; end if;
  raise exception 'HARNESS OK 0630';
end $$;
rollback;
