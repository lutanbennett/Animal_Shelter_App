-- consumer: none (the console half, #achid, will read these in src/app/platform/page.tsx, ProductAdminPanel.tsx and actions.ts, which makes this header stale by design)
--
-- #achid, schema half. The account holder contact on a shelter gains a LINE id, a Messenger id and a WhatsApp number.
--
--   shelters: three nullable text columns, no default, no constraint (so no existing shelter is touched or rejected)
--     account_holder_line       text   the raw LINE id (not a link)
--     account_holder_messenger  text   the raw Messenger username (not a link)
--     account_holder_whatsapp   text   a phone number WITH country code (wa.me fails silently without one)
--   product_admin_shelters(): 0462's function UNCHANGED plus those three output columns at the end. Same gate, owner, grants.
--   product_admin_set_shelter_account_holder: the 5-argument function REPLACED by one 8-argument function whose three new inputs
--     (p_line, p_messenger, p_whatsapp) DEFAULT TO NULL. Same gate (product administrator + aal2), nothing invented. The live console,
--     which sends five keys, still works and writes null to the new columns (all null today). NOT an overload: with a five-key call and
--     two candidates PostgREST cannot choose (PGRST203), and scripts/check-rpc-inputs.test.mjs reads one signature per name.
--
-- The return type changes, so product_admin_shelters() is dropped and recreated (as 0451, 0460 and 0462 did). Re-runnable.
-- TO UNDO: re-apply 0462's product_admin_shelters(); drop the 8-argument product_admin_set_shelter_account_holder and re-create 0428's 5-argument one;
-- drop the three columns.

alter table public.shelters add column if not exists account_holder_line text;
alter table public.shelters add column if not exists account_holder_messenger text;
alter table public.shelters add column if not exists account_holder_whatsapp text;

drop function if exists public.product_admin_set_shelter_account_holder(uuid, text, text, text, text);
drop function if exists public.product_admin_set_shelter_account_holder(uuid, text, text, text, text, text, text, text);
create function public.product_admin_set_shelter_account_holder(
  p_shelter uuid, p_name text, p_email text, p_phone text, p_location text, p_line text default null, p_messenger text default null, p_whatsapp text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_hdr text;
begin
  if not public.is_product_admin() then raise exception 'product admin only' using errcode = '42501'; end if;
  if (select auth.jwt() ->> 'aal') is distinct from 'aal2' then raise exception 'second step (aal2) required' using errcode = '42501'; end if;
  p_name := btrim(coalesce(p_name, '')); p_email := nullif(btrim(coalesce(p_email, '')), '');
  p_phone := nullif(btrim(coalesce(p_phone, '')), ''); p_location := nullif(btrim(coalesce(p_location, '')), '');
  p_line := nullif(btrim(coalesce(p_line, '')), ''); p_messenger := nullif(btrim(coalesce(p_messenger, '')), '');
  p_whatsapp := nullif(btrim(coalesce(p_whatsapp, '')), '');
  if p_name = '' or length(p_name) > 200 then raise exception 'the account holder needs a name (up to 200 characters)' using errcode = '22023'; end if;
  if p_email is not null and (p_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(p_email) > 320) then raise exception 'that does not look like an email address' using errcode = '22023'; end if;
  if length(coalesce(p_phone, '')) > 60 or length(coalesce(p_location, '')) > 200 then raise exception 'phone is up to 60 characters, location up to 200' using errcode = '22023'; end if;
  if length(coalesce(p_line, '')) > 100 or length(coalesce(p_messenger, '')) > 100 or length(coalesce(p_whatsapp, '')) > 60 then raise exception 'LINE and Messenger ids are up to 100 characters, WhatsApp up to 60' using errcode = '22023'; end if;
  if not exists (select 1 from public.shelters where id = p_shelter) then raise exception 'no such shelter' using errcode = '22023'; end if;
  v_hdr := current_setting('request.headers', true);
  perform set_config('request.headers', json_build_object('x-shelter-id', p_shelter::text)::text, true);
  update public.shelters set account_holder_name = p_name, account_holder_email = p_email, account_holder_phone = p_phone, account_holder_location = p_location,
    account_holder_line = p_line, account_holder_messenger = p_messenger, account_holder_whatsapp = p_whatsapp where id = p_shelter;
  perform set_config('request.headers', coalesce(v_hdr, ''), true);
end;
$$;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.product_admin_set_shelter_account_holder(uuid, text, text, text, text, text, text, text) owner to rls_definer;
  end if;
end $$;

revoke all on function public.product_admin_set_shelter_account_holder(uuid, text, text, text, text, text, text, text) from public, anon;
grant execute on function public.product_admin_set_shelter_account_holder(uuid, text, text, text, text, text, text, text) to authenticated, service_role;

drop function if exists public.product_admin_shelters();
create function public.product_admin_shelters()
returns table (
  id uuid, key text, name text, created_at timestamptz, hosts text[],
  has_host boolean, has_admin_role boolean, has_admin_login boolean, has_receipts boolean, has_defaults boolean, has_site_content boolean,
  drive_status text, calendar_status text, display_name text, short_name text,
  primary_host text, account_holder_name text, account_holder_email text, account_holder_phone text, account_holder_location text,
  enquiry_id uuid, archived_at timestamptz, public_site text, attached_hosts text[],
  is_trial boolean, trial_started_at timestamptz, trial_ends_at timestamptz,
  receipt_series text, receipt_issuers jsonb, receipt_series_correctable boolean,
  account_holder_line text, account_holder_messenger text, account_holder_whatsapp text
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
           s.receipt_series, s.receipt_issuers,
           (s.receipt_series is not null
              and not exists (select 1 from public.donation_receipts r where r.shelter_id = s.id and r.number ~ ('^' || s.receipt_series || '[0-9]{7}$'))
              and not exists (select 1 from public.receipt_counters rc where rc.series = s.receipt_series and rc.next_value <> 1)),
           s.account_holder_line, s.account_holder_messenger, s.account_holder_whatsapp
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
