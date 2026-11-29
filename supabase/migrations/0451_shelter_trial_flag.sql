-- consumer: src/app/platform/page.tsx, src/app/platform/ProductAdminPanel.tsx, src/app/platform/actions.ts, src/app/platform/enquire/actions.ts
--
-- #sndpt, first half (docs/decisions/2026-11-29-trial-shelters.md). Marks a shelter as a TRIAL SANDPIT and records when its trial ends.
--
-- THE FLAG DECIDES NOTHING ABOUT WHAT ANYONE MAY DO. No policy, function or page reads it to grant or deny; it exists for the trial
-- tooling (the soft-expiry notice and the two wipes, second half) and for the console to show. Clearing it turns a sandpit into an
-- ordinary live shelter with no other change. Lutan, 2026-11-28: "we tag these as trials with a flag that I can remove".
--
--   shelters.is_trial          boolean, default false
--   shelters.trial_started_at  when it was last marked a trial (kept when the flag is cleared, as history)
--   shelters.trial_ends_at     the soft expiry: a notice goes to the product administrators then; NOTHING is deleted by it
--   shelter_enquiries.wants_trial  the visitor ticked "I would like a trial" on the existing enquiry form (no second form)
--
-- product_admin_set_shelter_trial(shelter, on, ends_at): product administrator at aal2, the same gate as 0428's writes.
-- product_admin_shelters(): 0449's UNCHANGED plus three output columns at the end (is_trial, trial_started_at, trial_ends_at).
-- Re-runnable. TO UNDO: re-apply 0449's product_admin_shelters(); drop function product_admin_set_shelter_trial(uuid, boolean, timestamptz);
-- alter table shelters drop column is_trial, trial_started_at, trial_ends_at; alter table shelter_enquiries drop column wants_trial.

alter table public.shelters add column if not exists is_trial boolean not null default false;
alter table public.shelters add column if not exists trial_started_at timestamptz;
alter table public.shelters add column if not exists trial_ends_at timestamptz;
alter table public.shelter_enquiries add column if not exists wants_trial boolean not null default false;

create or replace function public.product_admin_set_shelter_trial(p_shelter uuid, p_trial boolean, p_ends_at timestamptz)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_hdr text;
begin
  if not public.is_product_admin() then raise exception 'product admin only' using errcode = '42501'; end if;
  if (select auth.jwt() ->> 'aal') is distinct from 'aal2' then raise exception 'second step (aal2) required' using errcode = '42501'; end if;
  if not exists (select 1 from public.shelters where id = p_shelter) then raise exception 'no such shelter' using errcode = '22023'; end if;
  if p_trial and p_ends_at is null then raise exception 'a trial needs an end date' using errcode = '22023'; end if;
  v_hdr := current_setting('request.headers', true);
  perform set_config('request.headers', json_build_object('x-shelter-id', p_shelter::text)::text, true);
  if p_trial then
    update public.shelters
       set trial_started_at = case when is_trial then trial_started_at else now() end,
           is_trial = true,
           trial_ends_at = p_ends_at
     where id = p_shelter;
  else
    -- Clearing keeps trial_started_at and trial_ends_at as history; only the flag is what anything reads.
    update public.shelters set is_trial = false where id = p_shelter;
  end if;
  perform set_config('request.headers', coalesce(v_hdr, ''), true);
end;
$$;

drop function if exists public.product_admin_shelters();
create function public.product_admin_shelters()
returns table (
  id uuid, key text, name text, created_at timestamptz, hosts text[],
  has_host boolean, has_admin_role boolean, has_admin_login boolean, has_receipts boolean, has_defaults boolean, has_site_content boolean,
  drive_status text, calendar_status text, display_name text, short_name text,
  primary_host text, account_holder_name text, account_holder_email text, account_holder_phone text, account_holder_location text,
  enquiry_id uuid, archived_at timestamptz, public_site text, attached_hosts text[],
  is_trial boolean, trial_started_at timestamptz, trial_ends_at timestamptz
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
           s.is_trial, s.trial_started_at, s.trial_ends_at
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
    alter function public.product_admin_set_shelter_trial(uuid, boolean, timestamptz) owner to rls_definer;
  end if;
end $$;

revoke all on function public.product_admin_shelters() from public, anon;
grant execute on function public.product_admin_shelters() to authenticated, service_role;
revoke all on function public.product_admin_set_shelter_trial(uuid, boolean, timestamptz) from public, anon;
grant execute on function public.product_admin_set_shelter_trial(uuid, boolean, timestamptz) to authenticated, service_role;
