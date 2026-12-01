-- consumer: src/app/platform/page.tsx, src/app/platform/ProductAdminPanel.tsx
--
-- #rcptn. The product-admin console can READ a shelter's receipt series and issuer. Nothing else changes.
--
-- WHY: the Setup list draws the receipts form only while the step is undone, so once a series is set the name and
-- address printed on receipts cannot be corrected from anywhere in the console. Lutan asked for the form to be
-- available at all times, with "a read only state for the starting number after it's been set".
--
-- The app half cannot be built without this read. setShelterReceipts() sends series, name and address together, and
-- product_admin_set_shelter_receipts (0419) REFUSES a series that differs from the stored one -- deliberately, in its
-- own words: "A series already issued under must not change: receipts carry its letters. Issuers may be corrected."
-- So a form drawn over a shelter that already has receipts must send the stored series back unchanged, and today the
-- panel has no way to know what it is. has_receipts (a boolean) is all it gets.
--
-- WHAT THIS DOES NOT DO, deliberately: it does not make the series editable, it does not touch
-- product_admin_set_shelter_receipts, and it adds no column to any table. It is two output columns on one definer
-- function, read by a screen only product administrators at aal2 can open.
--
--   product_admin_shelters(): 0451's function UNCHANGED plus two output columns at the end
--     receipt_series   text   the shelter's series, or null when none is set
--     receipt_issuers  jsonb  what is printed on receipts, keyed by country ({ TH: {...}, US: {...} })
--
-- A changed return type cannot be a "create or replace", so the function is dropped and recreated, exactly as 0451
-- did. Re-runnable. TO UNDO: re-apply 0451's product_admin_shelters().

drop function if exists public.product_admin_shelters();
create function public.product_admin_shelters()
returns table (
  id uuid, key text, name text, created_at timestamptz, hosts text[],
  has_host boolean, has_admin_role boolean, has_admin_login boolean, has_receipts boolean, has_defaults boolean, has_site_content boolean,
  drive_status text, calendar_status text, display_name text, short_name text,
  primary_host text, account_holder_name text, account_holder_email text, account_holder_phone text, account_holder_location text,
  enquiry_id uuid, archived_at timestamptz, public_site text, attached_hosts text[],
  is_trial boolean, trial_started_at timestamptz, trial_ends_at timestamptz,
  receipt_series text, receipt_issuers jsonb
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare v_hdr text; v_ids uuid[]; v_id uuid;
begin
  if not public.is_product_admin() then return; end if;
  v_hdr := current_setting('request.headers', true);
  select array_agg(s0.id order by s0.created_at, s0.key) into v_ids from public.shelters s0;
  foreach v_id in array coalesce(v_ids, '{}'::uuid[]) loop
    perform set_config('request.headers', json_build_object('x-shelter-id', v_id::text)::text, true);
    return query
    select s.id, s.key, s.name, s.created_at,
           coalesce((select array_agg(h.host order by h.host) from public.shelter_hosts h where h.shelter_id = s.id), '{}'),
           exists (select 1 from public.shelter_hosts h where h.shelter_id = s.id),
           exists (select 1 from public.roles r where r.shelter_id = s.id and r.is_admin),
           exists (select 1 from public.roles r join public.user_roles ur on ur.role_id = r.id where r.shelter_id = s.id and r.is_admin),
           (s.receipt_series is not null and s.receipt_issuers is not null
              and exists (select 1 from public.receipt_counters rc where rc.shelter_id = s.id and rc.series = s.receipt_series)),
           (exists (select 1 from public.site_pages x where x.shelter_id = s.id)
              and exists (select 1 from public.public_stat_switches x where x.shelter_id = s.id)
              and exists (select 1 from public.bill_kinds x where x.shelter_id = s.id)
              and exists (select 1 from public.frequency x where x.shelter_id = s.id)),
           exists (select 1 from public.site_content c where c.shelter_id = s.id),
           coalesce((select case when d.oauth_client_id is null or d.oauth_client_secret_enc is null or d.refresh_token_enc is null then 'incomplete'
                                 when d.token_status = 'dead' then 'dead' else 'connected' end
                       from public.shelter_drive_credentials d where d.shelter_id = s.id), 'not_started'),
           coalesce((select case when c.calendar_id is null or c.oauth_client_id is null or c.oauth_client_secret_enc is null or c.refresh_token_enc is null then 'incomplete'
                                 when c.token_status = 'dead' then 'dead' else 'connected' end
                       from public.shelter_calendar_credentials c where c.shelter_id = s.id), 'not_started'),
           s.display_name, s.short_name,
           (select h.host from public.shelter_hosts h where h.shelter_id = s.id and h.is_primary),
           s.account_holder_name, s.account_holder_email, s.account_holder_phone, s.account_holder_location,
           s.enquiry_id, s.archived_at, s.public_site,
           coalesce((select array_agg(h.host order by h.host) from public.shelter_hosts h where h.shelter_id = s.id and h.attach_to_worker), '{}'),
           s.is_trial, s.trial_started_at, s.trial_ends_at,
           s.receipt_series, s.receipt_issuers
      from public.shelters s
      where s.id = v_id;
  end loop;
  perform set_config('request.headers', coalesce(v_hdr, ''), true);
end;
$$;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.product_admin_shelters() owner to rls_definer;
  end if;
end $$;

revoke all on function public.product_admin_shelters() from public, anon;
grant execute on function public.product_admin_shelters() to authenticated, service_role;
