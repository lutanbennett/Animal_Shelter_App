-- consumer: src/lib/financial-year.ts, src/app/management/donations/page.tsx
-- #ainav t6: a financial year, from the shelter's country (the country row wins, as for tax and currency in 0607).
--   countries.fy_start_month        1-12, the month the financial year begins. TH = 1 (the shelter keeps its books by the calendar year; the
--                                   government's October fiscal year is not the shelter's bookkeeping year), AU = 7.
--   shelter_fy_start_month()        the caller's shelter's country's value; 1 where no country row answers.
-- A separate function, so shelter_region()'s columns and order are untouched. Re-runnable.
alter table public.countries add column if not exists fy_start_month smallint not null default 1;
alter table public.countries drop constraint if exists countries_fy_start_month_check;
alter table public.countries add constraint countries_fy_start_month_check check (fy_start_month between 1 and 12);
update public.countries set fy_start_month = 1 where code = 'TH';
update public.countries set fy_start_month = 7 where code = 'AU';

create or replace function public.shelter_fy_start_month()
  returns smallint language sql stable security definer set search_path = public
as $$
  select coalesce((select c.fy_start_month from shelters s join countries c on c.code = s.country_code where s.id = current_shelter_id()), 1::smallint);
$$;
revoke all on function public.shelter_fy_start_month() from public, anon;
grant execute on function public.shelter_fy_start_month() to authenticated, service_role;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.shelter_fy_start_month() owner to rls_definer;
  end if;
end $$;
