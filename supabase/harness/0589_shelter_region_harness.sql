-- #regst t1 (0589): a shelter's region. Rolls back. Run: node scripts/run-harness.mjs supabase/harness/0589_shelter_region_harness.sql
-- Passes by raising 'HARNESS OK regst region'.
begin;
do $$
declare u uuid; a uuid; b uuid; r record; failed boolean; msg text; n int;
begin
  select id into u from auth.users where email is not null order by created_at limit 1;
  insert into public.product_admins (user_id) values (u) on conflict do nothing;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal2')::text, true);
  a := public.product_admin_create_shelter('zz-regst-a', 'ZZ regst A');
  b := public.product_admin_create_shelter('zz-regst-b', 'ZZ regst B');
  reset role;

  -- a new shelter starts as Thailand, VAT 7, baht, Bangkok
  select * into r from public.shelters where id = a;
  if r.country_code <> 'TH' or r.tax_name <> 'VAT' or r.tax_rate <> 7 or r.currency_code <> 'THB' or r.time_zone <> 'Asia/Bangkok' then
    raise exception 'new shelter did not get the Thai defaults'; end if;
  if exists (select 1 from public.shelters where country_code is null or currency_code is null or time_zone is null) then raise exception 'a shelter has no region'; end if;

  -- the product administrator can set it
  set local role authenticated;
  perform public.product_admin_set_shelter_region(a, 'au', 'GST', 10, 'aud');
  reset role;
  select * into r from public.shelters where id = a;
  if r.country_code <> 'AU' or r.tax_name <> 'GST' or r.tax_rate <> 10 or r.currency_code <> 'AUD' then raise exception 'the write did not land'; end if;
  if (select time_zone from public.shelters where id = a) <> 'Asia/Bangkok' then raise exception 'the write touched the zone'; end if;
  if (select country_code from public.shelters where id = b) <> 'TH' then raise exception 'the write touched the other shelter'; end if;
  -- a tax at zero is a tax; no tax is none
  set local role authenticated;
  perform public.product_admin_set_shelter_region(a, 'AU', 'GST', 0, 'AUD');
  reset role;
  select * into r from public.shelters where id = a;
  set local role authenticated;
  if r.tax_name is null or r.tax_rate <> 0 then raise exception 'a tax at zero was lost'; end if;
  perform public.product_admin_set_shelter_region(a, 'AU', '', null, 'AUD');
  reset role;
  select * into r from public.shelters where id = a;
  if r.tax_name is not null or r.tax_rate is not null then raise exception 'no tax was not stored as none'; end if;

  -- bad values are refused, in words
  set local role authenticated;
  failed := false; begin perform public.product_admin_set_shelter_region(a, 'THA', 'VAT', 7, 'THB'); exception when others then failed := true; msg := sqlerrm; end;
  if not failed or msg not like '%country%' then raise exception 'bad country not refused in words: %', msg; end if;
  failed := false; begin perform public.product_admin_set_shelter_region(a, 'TH', 'VAT', 7, 'BAHT'); exception when others then failed := true; msg := sqlerrm; end;
  if not failed or msg not like '%currency%' then raise exception 'bad currency not refused in words: %', msg; end if;
  failed := false; begin perform public.product_admin_set_shelter_region(a, 'TH', 'VAT', 101, 'THB'); exception when others then failed := true; msg := sqlerrm; end;
  if not failed or msg not like '%rate%' then raise exception 'rate 101 not refused in words: %', msg; end if;
  failed := false; begin perform public.product_admin_set_shelter_region(a, 'TH', 'VAT', -1, 'THB'); exception when others then failed := true; end;
  if not failed then raise exception 'rate -1 accepted'; end if;
  failed := false; begin perform public.product_admin_set_shelter_region(a, 'TH', 'VAT', null, 'THB'); exception when others then failed := true; msg := sqlerrm; end;
  if not failed or msg not like '%both%' then raise exception 'name without rate not refused in words: %', msg; end if;
  reset role;
  -- a bad zone is refused wherever it is written (the one door does not write it; a direct write is refused too)
  failed := false; begin update public.shelters set time_zone = 'Mars/Olympus' where id = a; exception when others then failed := true; msg := sqlerrm; end;
  if not failed or msg not like '%time zone%' then raise exception 'bad zone not refused in words: %', msg; end if;
  update public.shelters set time_zone = 'America/New_York' where id = a; -- a real name is accepted

  -- an Admin of the shelter, an ordinary login and an anonymous one cannot write it
  delete from public.product_admins where user_id = u; -- no longer a product administrator, still aal2
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal2')::text, true);
  failed := false; begin perform public.product_admin_set_shelter_region(a, 'US', 'Sales tax', 5, 'USD'); exception when others then failed := true; end;
  if not failed then raise exception 'a login who is not a product administrator set the region'; end if;
  begin update public.shelters set country_code = 'US' where id = a; exception when others then null; end;
  begin update public.shelters set country_code = 'US' where id = b; exception when others then null; end;
  reset role;
  if exists (select 1 from public.shelters where id in (a, b) and country_code = 'US') then raise exception 'a login wrote shelters directly'; end if;
  set local role anon;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  failed := false; begin perform public.product_admin_set_shelter_region(a, 'US', 'Sales tax', 5, 'USD'); exception when others then failed := true; end;
  if not failed then raise exception 'anon set the region'; end if;
  failed := false; begin perform * from public.shelter_region(); exception when others then failed := true; end;
  if not failed then raise exception 'anon read the region'; end if;
  reset role;

  -- a shelter's own login reads its own region only
  insert into public.product_admins (user_id) values (u) on conflict do nothing;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal2')::text, true);
  perform public.product_admin_set_shelter_region(b, 'NZ', 'GST', 15, 'NZD');
  reset role;
  delete from public.product_admins where user_id = u;
  set local role authenticated;
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  select * into r from public.shelter_region();
  if r.country_code <> 'AU' or r.is_fallback then raise exception 'shelter A did not read its own region: %', r.country_code; end if;
  select count(*) into n from public.shelter_region();
  if n <> 1 then raise exception 'shelter_region returned % rows', n; end if;
  perform set_config('request.headers', json_build_object('x-shelter-id', b)::text, true);
  select * into r from public.shelter_region();
  if r.country_code <> 'NZ' then raise exception 'shelter B read the wrong region: %', r.country_code; end if;
  -- the console list is for product administrators only
  select count(*) into n from public.product_admin_shelter_regions();
  if n <> 0 then raise exception 'a non-product-administrator read the console list'; end if;
  reset role;

  raise exception 'HARNESS OK regst region';
end $$;
rollback;
