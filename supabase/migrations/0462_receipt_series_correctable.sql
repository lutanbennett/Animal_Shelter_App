-- consumer: src/app/platform/page.tsx, src/app/platform/ProductAdminPanel.tsx
--
-- #rcpsx. A shelter that set the wrong receipt letters and has issued NOTHING can correct them. A shelter that has issued a
-- receipt still cannot, with the same message as before.
--
-- WHY: 0419's refusal says "A series already issued under must not change: receipts carry its letters", but it tested
-- whether a series was ever SET (v_old is not null), not whether anything was ISSUED. receipt_counters.next_value starts at
-- 1 (0416/0419) and only issue_donation_receipt() moves it (0395), so a typo with no receipts was refused by a rule written
-- to protect receipts that did not exist.
--
--   product_admin_set_shelter_receipts(): 0419's body with the one guard narrowed. "Issued" is either signal, so both must be
--     clear: a donation_receipts row of this shelter carrying the old letters, or the old counter moved off 1. On a correction
--     the unused old counter row is deleted (series is receipt_counters' primary key, so an orphan would hold the letters
--     for nobody and a later shelter's counter insert would silently do nothing). The new series is refused if any other
--     shelter's counter or shelter row already holds it. Every other guard unchanged.
--   product_admin_shelters(): 0460's function plus one output column, receipt_series_correctable boolean: true when a
--     series is set and nothing has been issued under it. A boolean, not the counter, so the rule stays here.
--
-- Re-runnable. TO UNDO: re-apply 0419's product_admin_set_shelter_receipts and 0460's product_admin_shelters.

create or replace function public.product_admin_set_shelter_receipts(p_shelter uuid, p_series text, p_issuers jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_hdr text; v_old text; v_correcting boolean := false;
begin
  if not public.is_product_admin() then raise exception 'product admin only' using errcode = '42501'; end if;
  if (select auth.jwt() ->> 'aal') is distinct from 'aal2' then raise exception 'second step (aal2) required' using errcode = '42501'; end if;
  select receipt_series into v_old from public.shelters where id = p_shelter;
  if not found then raise exception 'no such shelter' using errcode = '22023'; end if;
  -- 0419: the shelter-scope policies read the x-shelter-id request header. A product administrator's request names no shelter, or another one,
  -- so every write below was refused. Scope this call (this transaction only) to the shelter being set up, after the checks above.
  v_hdr := current_setting('request.headers', true);
  perform set_config('request.headers', json_build_object('x-shelter-id', p_shelter::text)::text, true);
  p_series := upper(btrim(coalesce(p_series, '')));
  if p_series !~ '^[A-Z]+$' then raise exception 'receipt series must be capital letters' using errcode = '22023'; end if;
  if jsonb_typeof(p_issuers) is distinct from 'object' or p_issuers = '{}'::jsonb then raise exception 'receipt issuers must be an object keyed by country' using errcode = '22023'; end if;
  -- A series already issued under must not change: receipts carry its letters. Issuers may be corrected.
  -- 0462: the refusal protects receipts that carry the letters, so it applies only once one exists. While nothing has been
  -- issued (no receipt row carries the old letters and its counter has not moved from 1) the letters may be corrected.
  if v_old is not null and v_old <> p_series then
    if exists (select 1 from public.donation_receipts r where r.shelter_id = p_shelter and r.number ~ ('^' || v_old || '[0-9]{7}$'))
       or exists (select 1 from public.receipt_counters rc where rc.series = v_old and rc.next_value <> 1)
    then raise exception 'this shelter already has receipt series %', v_old using errcode = '23505'; end if;
    v_correcting := true;
  end if;
  if (v_old is null or v_correcting) and exists (select 1 from public.shelters where receipt_series = p_series and id <> p_shelter) then raise exception 'receipt series already used by another shelter' using errcode = '23505'; end if;
  if exists (select 1 from public.receipt_counters rc where rc.series = p_series and rc.shelter_id is distinct from p_shelter) then raise exception 'receipt series already used by another shelter' using errcode = '23505'; end if;
  -- The old counter row is unused (next_value 1) and its series is the table's primary key: left behind it would hold the
  -- letters for nobody, so it goes. Nothing issued under it, so nothing refers to it.
  if v_correcting then delete from public.receipt_counters where series = v_old and shelter_id = p_shelter and next_value = 1; end if;
  update public.shelters set receipt_series = p_series, receipt_issuers = p_issuers where id = p_shelter;
  insert into public.receipt_counters (series, next_value, shelter_id) values (p_series, 1, p_shelter) on conflict (series) do nothing;
  perform set_config('request.headers', coalesce(v_hdr, ''), true);
end;
$$;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.product_admin_set_shelter_receipts(uuid, text, jsonb) owner to rls_definer;
  end if;
end $$;

revoke all on function public.product_admin_set_shelter_receipts(uuid, text, jsonb) from public, anon;
grant execute on function public.product_admin_set_shelter_receipts(uuid, text, jsonb) to authenticated, service_role;

drop function if exists public.product_admin_shelters();
create function public.product_admin_shelters()
returns table (
  id uuid, key text, name text, created_at timestamptz, hosts text[],
  has_host boolean, has_admin_role boolean, has_admin_login boolean, has_receipts boolean, has_defaults boolean, has_site_content boolean,
  drive_status text, calendar_status text, display_name text, short_name text,
  primary_host text, account_holder_name text, account_holder_email text, account_holder_phone text, account_holder_location text,
  enquiry_id uuid, archived_at timestamptz, public_site text, attached_hosts text[],
  is_trial boolean, trial_started_at timestamptz, trial_ends_at timestamptz,
  receipt_series text, receipt_issuers jsonb, receipt_series_correctable boolean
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
              and not exists (select 1 from public.receipt_counters rc where rc.series = s.receipt_series and rc.next_value <> 1))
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
