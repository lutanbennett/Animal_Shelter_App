-- #regst t11 (0607): a country's settings once, read by every shelter in it. Rolls back. Run: node scripts/run-harness.mjs supabase/harness/0607_countries_harness.sql
-- Passes by raising 'HARNESS OK regst countries'.
begin;
do $$
declare u uuid; a uuid; b uuid; ra record; rb record; failed boolean;
begin
  select id into u from auth.users where email is not null order by created_at limit 1;
  insert into public.product_admins (user_id) values (u) on conflict do nothing;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal2')::text, true);
  a := public.product_admin_create_shelter('zz-ctry-a', 'ZZ ctry A');
  b := public.product_admin_create_shelter('zz-ctry-b', 'ZZ ctry B');
  perform public.product_admin_set_country('au', 'GST', 10, 'aud');
  perform public.product_admin_set_shelter_country(a, 'AU');
  perform public.product_admin_set_shelter_country(b, 'AU');
  reset role;
  -- shelter_region() as each shelter
  perform set_config('request.headers', json_build_object('x-shelter-id', a::text)::text, true);
  select * into ra from public.shelter_region();
  perform set_config('request.headers', json_build_object('x-shelter-id', b::text)::text, true);
  select * into rb from public.shelter_region();
  if ra.tax_rate <> 10 or rb.tax_rate <> 10 or ra.currency_code <> 'AUD' or rb.tax_name <> 'GST' then raise exception 'shelters do not share the country values: % %', ra, rb; end if;
  -- change the country once: both follow
  set local role authenticated;
  perform public.product_admin_set_country('AU', 'GST', 12.5, 'AUD');
  reset role;
  perform set_config('request.headers', json_build_object('x-shelter-id', a::text)::text, true);
  select * into ra from public.shelter_region();
  perform set_config('request.headers', json_build_object('x-shelter-id', b::text)::text, true);
  select * into rb from public.shelter_region();
  if ra.tax_rate <> 12.5 or rb.tax_rate <> 12.5 then raise exception 'changing the country did not change both'; end if;
  -- a country with no row falls back to the shelter's own columns
  update public.shelters set country_code = 'ZZ', tax_rate = 3, tax_name = 'X' where id = a;
  perform set_config('request.headers', json_build_object('x-shelter-id', a::text)::text, true);
  select * into ra from public.shelter_region();
  if ra.tax_rate <> 3 then raise exception 'no fallback to the shelter columns'; end if;
  -- pointing a shelter at a country with no row is refused
  failed := false;
  begin
    set local role authenticated;
    perform public.product_admin_set_shelter_country(a, 'QQ');
  exception when others then failed := true; end;
  reset role;
  if not failed then raise exception 'unknown country was accepted'; end if;
  raise exception 'HARNESS OK regst countries';
end $$;
