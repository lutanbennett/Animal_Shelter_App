-- consumer: src/lib/region.ts, src/app/platform/actions.ts, src/app/platform/page.tsx, src/app/platform/RegionForm.tsx
-- #regst t11: a country's settings are entered ONCE and read by every shelter in that country.
--   public.countries                            keyed by the two-letter code: tax name, tax rate, currency and (optional) time zone.
--   public.shelter_region()                     same shape as before; reads through the shelter's country row, and falls back to the
--                                               shelter's own 0589 columns ONLY where its country has no row (and the Thai values where it has no shelter).
--   public.product_admin_countries()            platform console: every country.
--   public.product_admin_set_country()          platform console: create or edit a country's settings (one place, all its shelters follow).
--   public.product_admin_set_shelter_country()  platform console: point a shelter at a country that has a row.
-- The old shelters.tax_name/tax_rate/currency_code/time_zone columns are KEPT as the fallback (and product_admin_set_shelter_region still
-- writes them): dropping them would be a second, irreversible change with nothing needing it. Re-runnable.
-- Seed: dev holds one distinct region, TH | VAT | 7 | THB | Asia/Bangkok, so one row, seeded from the shelters themselves.

create table if not exists public.countries (
  code          text primary key check (code ~ '^[A-Z]{2}$'),
  tax_name      text,
  tax_rate      numeric(5,2),
  currency_code text not null check (currency_code ~ '^[A-Z]{3}$'),
  time_zone     text,
  created_at    timestamptz not null default now(),
  constraint countries_tax_check check (
    (tax_name is null) = (tax_rate is null)
    and (tax_name is null or (btrim(tax_name) <> '' and length(tax_name) <= 30))
    and (tax_rate is null or (tax_rate >= 0 and tax_rate <= 100)))
);
alter table public.countries enable row level security;
revoke all on public.countries from public, anon;
grant select on public.countries to authenticated, service_role;
drop policy if exists countries_read on public.countries;
create policy countries_read on public.countries for select to authenticated using (public.is_admin() or public.is_product_admin());

drop policy if exists countries_write on public.countries;
create policy countries_write on public.countries for all to authenticated using (public.is_product_admin()) with check (public.is_product_admin());
grant insert, update on public.countries to authenticated;

insert into public.countries (code, tax_name, tax_rate, currency_code, time_zone)
select distinct on (country_code) country_code, tax_name, tax_rate, currency_code, time_zone
  from public.shelters order by country_code, created_at
on conflict (code) do nothing;

create or replace function public.shelter_region()
  returns table (country_code text, tax_name text, tax_rate numeric, currency_code text, time_zone text, is_fallback boolean)
  language sql stable security definer set search_path = public
as $$
  select s.country_code,
         case when c.code is null then s.tax_name else c.tax_name end,
         case when c.code is null then s.tax_rate else c.tax_rate end,
         coalesce(c.currency_code, s.currency_code),
         coalesce(c.time_zone, s.time_zone),
         false
    from shelters s left join countries c on c.code = s.country_code where s.id = current_shelter_id()
  union all
  select 'TH', 'VAT', 7::numeric, 'THB', 'Asia/Bangkok', true where not exists (select 1 from shelters s where s.id = current_shelter_id());
$$;
revoke all on function public.shelter_region() from public, anon;
grant execute on function public.shelter_region() to authenticated, service_role;

create or replace function public.product_admin_countries()
  returns table (code text, tax_name text, tax_rate numeric, currency_code text, time_zone text)
  language sql stable security definer set search_path = public
as $$
  select c.code, c.tax_name, c.tax_rate, c.currency_code, c.time_zone
    from countries c where coalesce((select is_product_admin()), false) order by c.code;
$$;
revoke all on function public.product_admin_countries() from public, anon;
grant execute on function public.product_admin_countries() to authenticated, service_role;

create or replace function public.product_admin_set_country(p_code text, p_tax_name text, p_tax_rate numeric, p_currency text)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_product_admin() then raise exception 'product admin only' using errcode = '42501'; end if;
  if (select auth.jwt() ->> 'aal') is distinct from 'aal2' then raise exception 'second step (aal2) required' using errcode = '42501'; end if;
  p_code := upper(btrim(coalesce(p_code, '')));
  p_currency := upper(btrim(coalesce(p_currency, '')));
  p_tax_name := nullif(btrim(coalesce(p_tax_name, '')), '');
  if p_code !~ '^[A-Z]{2}$' then raise exception 'the country is two capital letters, for example TH' using errcode = '22023'; end if;
  if p_currency !~ '^[A-Z]{3}$' then raise exception 'the currency is three capital letters, for example THB' using errcode = '22023'; end if;
  if (p_tax_name is null) <> (p_tax_rate is null) then raise exception 'give both the tax name and its rate, or neither for no tax' using errcode = '22023'; end if;
  if p_tax_name is not null and (length(p_tax_name) > 30 or p_tax_rate < 0 or p_tax_rate > 100) then
    raise exception 'the tax name is up to 30 characters and the rate is from 0 to 100' using errcode = '22023';
  end if;
  insert into public.countries (code, tax_name, tax_rate, currency_code) values (p_code, p_tax_name, p_tax_rate, p_currency)
  on conflict (code) do update set tax_name = excluded.tax_name, tax_rate = excluded.tax_rate, currency_code = excluded.currency_code;
end;
$$;

create or replace function public.product_admin_set_shelter_country(p_shelter uuid, p_code text)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_hdr text;
begin
  if not public.is_product_admin() then raise exception 'product admin only' using errcode = '42501'; end if;
  if (select auth.jwt() ->> 'aal') is distinct from 'aal2' then raise exception 'second step (aal2) required' using errcode = '42501'; end if;
  p_code := upper(btrim(coalesce(p_code, '')));
  if not exists (select 1 from public.countries where code = p_code) then raise exception 'that country has no settings yet: enter them first' using errcode = '22023'; end if;
  if not exists (select 1 from public.shelters where id = p_shelter) then raise exception 'no such shelter' using errcode = '22023'; end if;
  v_hdr := current_setting('request.headers', true);
  perform set_config('request.headers', json_build_object('x-shelter-id', p_shelter::text)::text, true);
  update public.shelters set country_code = p_code where id = p_shelter;
  perform set_config('request.headers', coalesce(v_hdr, ''), true);
end;
$$;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.shelter_region() owner to rls_definer;
    alter function public.product_admin_countries() owner to rls_definer;
    alter function public.product_admin_set_country(text, text, numeric, text) owner to rls_definer;
    alter function public.product_admin_set_shelter_country(uuid, text) owner to rls_definer;
  end if;
end $$;
revoke all on function public.product_admin_set_country(text, text, numeric, text) from public, anon;
grant execute on function public.product_admin_set_country(text, text, numeric, text) to authenticated, service_role;
revoke all on function public.product_admin_set_shelter_country(uuid, text) from public, anon;
grant execute on function public.product_admin_set_shelter_country(uuid, text) to authenticated, service_role;

notify pgrst, 'reload schema';
