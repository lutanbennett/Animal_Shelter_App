-- consumer: src/lib/region.ts, src/app/platform/actions.ts, src/app/platform/page.tsx, src/app/platform/ProductAdminPanel.tsx
-- #regst t1: a shelter's region, in one place. Spec: docs/decisions/2026-12-20-regional-settings.md.
--   shelters.country_code / tax_name / tax_rate / currency_code / time_zone   separate columns, every existing shelter gets Thailand, VAT 7, THB, Asia/Bangkok.
--   public.shelter_region()                    the one reader, for the caller's own shelter; falls back to the Thai values and says so (is_fallback).
--   public.product_admin_shelter_regions()     platform console: every shelter's region.
--   public.product_admin_set_shelter_region()  platform console: the one write. The time zone is NOT a parameter: nothing reads it yet (#regst t6-t8).
-- No tax is tax_name null AND tax_rate null; a tax at zero is a name with rate 0 (a check keeps the two together).
-- Nothing reads these yet, so nothing a Thai shelter sees changes. A function of its own, NOT a widening of product_admin_shelters().
-- Re-runnable. Undo (new file): drop the three functions and the five columns.

-- Added WITH their defaults, so every existing shelter is filled once (Thailand, VAT 7, baht, Bangkok) and a re-run never overwrites a value.
-- A new shelter gets the same from the column defaults; a value can never be missing (the three that cannot be absent are not null).
alter table public.shelters add column if not exists country_code  text    not null default 'TH';
alter table public.shelters add column if not exists tax_name      text             default 'VAT';
alter table public.shelters add column if not exists tax_rate      numeric(5,2)     default 7;
alter table public.shelters add column if not exists currency_code text    not null default 'THB';
alter table public.shelters add column if not exists time_zone     text    not null default 'Asia/Bangkok';

alter table public.shelters drop constraint if exists shelters_region_check;
alter table public.shelters add constraint shelters_region_check check (
  country_code ~ '^[A-Z]{2}$' and currency_code ~ '^[A-Z]{3}$'
  and (tax_name is null) = (tax_rate is null)
  and (tax_name is null or (btrim(tax_name) <> '' and length(tax_name) <= 30))
  and (tax_rate is null or (tax_rate >= 0 and tax_rate <= 100)));

-- A zone must be a real name; a CHECK cannot read a catalogue view, so a trigger asks pg_timezone_names.
create or replace function private.shelters_zone_known() returns trigger language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.time_zone) then
    raise exception 'unknown time zone: %', new.time_zone using errcode = '22023';
  end if;
  return new;
end $$;
revoke all on function private.shelters_zone_known() from public, anon, authenticated;
drop trigger if exists shelters_zone_known on public.shelters;
create trigger shelters_zone_known before insert or update of time_zone on public.shelters
  for each row execute function private.shelters_zone_known();

-- THE reader. A login reads only its own shelter (current_shelter_id()); no argument, so it cannot be pointed at another.
create or replace function public.shelter_region()
  returns table (country_code text, tax_name text, tax_rate numeric, currency_code text, time_zone text, is_fallback boolean)
  language sql stable security definer set search_path = public
as $$
  select s.country_code, s.tax_name, s.tax_rate, s.currency_code, s.time_zone, false from shelters s where s.id = current_shelter_id()
  union all
  select 'TH', 'VAT', 7::numeric, 'THB', 'Asia/Bangkok', true where not exists (select 1 from shelters s where s.id = current_shelter_id());
$$;
revoke all on function public.shelter_region() from public, anon;
grant execute on function public.shelter_region() to authenticated, service_role;

create or replace function public.product_admin_shelter_regions()
  returns table (shelter_id uuid, country_code text, tax_name text, tax_rate numeric, currency_code text, time_zone text)
  language sql stable security definer set search_path = public
as $$
  select s.id, s.country_code, s.tax_name, s.tax_rate, s.currency_code, s.time_zone
    from shelters s where coalesce((select is_product_admin()), false) order by s.created_at, s.id;
$$;
revoke all on function public.product_admin_shelter_regions() from public, anon;
grant execute on function public.product_admin_shelter_regions() to authenticated, service_role;

create or replace function public.product_admin_set_shelter_region(p_shelter uuid, p_country text, p_tax_name text, p_tax_rate numeric, p_currency text)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_hdr text;
begin
  if not public.is_product_admin() then raise exception 'product admin only' using errcode = '42501'; end if;
  if (select auth.jwt() ->> 'aal') is distinct from 'aal2' then raise exception 'second step (aal2) required' using errcode = '42501'; end if;
  p_country := upper(btrim(coalesce(p_country, '')));
  p_currency := upper(btrim(coalesce(p_currency, '')));
  p_tax_name := nullif(btrim(coalesce(p_tax_name, '')), '');
  if p_country !~ '^[A-Z]{2}$' then raise exception 'the country is two capital letters, for example TH' using errcode = '22023'; end if;
  if p_currency !~ '^[A-Z]{3}$' then raise exception 'the currency is three capital letters, for example THB' using errcode = '22023'; end if;
  if (p_tax_name is null) <> (p_tax_rate is null) then raise exception 'give both the tax name and its rate, or neither for no tax' using errcode = '22023'; end if;
  if p_tax_name is not null and (length(p_tax_name) > 30 or p_tax_rate < 0 or p_tax_rate > 100) then
    raise exception 'the tax name is up to 30 characters and the rate is from 0 to 100' using errcode = '22023';
  end if;
  if not exists (select 1 from public.shelters where id = p_shelter) then raise exception 'no such shelter' using errcode = '22023'; end if;
  v_hdr := current_setting('request.headers', true);
  perform set_config('request.headers', json_build_object('x-shelter-id', p_shelter::text)::text, true);
  update public.shelters set country_code = p_country, currency_code = p_currency, tax_name = p_tax_name, tax_rate = p_tax_rate where id = p_shelter;
  perform set_config('request.headers', coalesce(v_hdr, ''), true);
end;
$$;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.shelter_region() owner to rls_definer;
    alter function public.product_admin_shelter_regions() owner to rls_definer;
    alter function public.product_admin_set_shelter_region(uuid, text, text, numeric, text) owner to rls_definer;
  end if;
end $$;
revoke all on function public.product_admin_set_shelter_region(uuid, text, text, numeric, text) from public, anon;
grant execute on function public.product_admin_set_shelter_region(uuid, text, text, numeric, text) to authenticated, service_role;

notify pgrst, 'reload schema';
