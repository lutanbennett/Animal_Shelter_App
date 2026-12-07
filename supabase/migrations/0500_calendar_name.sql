-- consumer: src/lib/google/shelter-calendar-status.ts, src/app/admin/CalendarStatus.tsx, src/lib/google/shelter-google-connect.ts, scripts/lib/connect-shelter-calendar.mjs
--
-- Backlog #calid: Settings shows the connected calendar's NAME instead of its raw id. Stored at connect time, because Settings reads
-- stored status only and never calls Google. Null for every connection made before this: the screen falls back to the id.
-- shelter_calendar_status() is 0410's, unchanged but for the new column. The return type changes, so it is dropped and made again,
-- with 0410's grants and owner. Re-runnable. TO UNDO: re-run 0410 after dropping the function, then drop the column.

alter table public.shelter_calendar_credentials add column if not exists calendar_name text;

drop function if exists public.shelter_calendar_status();

create or replace function public.shelter_calendar_status()
returns table (token_status text, last_checked_at timestamptz, last_error text, calendar_id text, calendar_account_email text, connected boolean, calendar_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select c.token_status, c.last_checked_at, c.last_error, c.calendar_id, c.calendar_account_email,
         (c.calendar_id is not null and c.oauth_client_id is not null and c.oauth_client_secret_enc is not null and c.refresh_token_enc is not null),
         c.calendar_name
  from public.shelter_calendar_credentials c
  where public.is_admin()
    and c.shelter_id = public.current_shelter_id();
$$;

revoke all on function public.shelter_calendar_status() from public, anon;
grant execute on function public.shelter_calendar_status() to authenticated, service_role;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.shelter_calendar_status() owner to rls_definer;
  end if;
end $$;
