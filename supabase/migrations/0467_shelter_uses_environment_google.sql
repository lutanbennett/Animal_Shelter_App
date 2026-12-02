-- consumer: src/lib/google/shelter-drive-credentials.ts, src/lib/google/shelter-calendar-credentials.ts, src/lib/google/shelter-google-connect.ts, src/lib/shelter-settings.ts, src/lib/status/alerts.ts, scripts/pi/drive-mirror.mjs, scripts/connect-shelter-calendar.mjs
--
-- #shfbk. Which shelter may use the environment's Google settings (Drive and Calendar) when it has no row of its own was the literal
-- FALLBACK_SHELTER_KEY = "lanna" in app code, so renaming that shelter's key silently stopped its credentials resolving. It is now a
-- fact about the shelter, stored on the shelter: shelters.uses_environment_google. The key is a handle again and can be renamed.
--
-- AT MOST ONE shelter may hold it: the partial unique index below makes a second holder a database error, not a precedence rule
-- nobody wrote down. Zero holders is allowed (a fresh database, or a deployment where every shelter has its own Google account).
--
-- Set for exactly the shelter that has it today, `lanna`, and only when no shelter holds it yet, so a re-run never moves it.
--
-- audit_scaffold_shelter() (0463) carried the same literal as `s.key <> 'lanna'` and it GUARDS the real shelter's audit history. It now
-- asks the column instead: the shelter holding the flag is never scaffolding. The other conditions (a login holds a role in it, a human
-- actor wrote an audit row) fail for a real shelter on their own, so the guard does not rest on the flag alone.
--
-- Re-runnable. TO UNDO: restore the 0463 body of audit_scaffold_shelter(), drop index shelters_one_env_google_idx, drop the column.

alter table public.shelters add column if not exists uses_environment_google boolean not null default false;

create unique index if not exists shelters_one_env_google_idx on public.shelters ((true)) where uses_environment_google;

update public.shelters set uses_environment_google = true
 where key = 'lanna' and not exists (select 1 from public.shelters where uses_environment_google);

create or replace function audit_scaffold_shelter(p_shelter uuid)
returns boolean
language sql
stable
set search_path = public
as $$
  select p_shelter is not null
    and exists (select 1 from shelters s
                where s.id = p_shelter and s.archived_at is not null and not s.is_trial
                  and s.trial_started_at is null and not s.uses_environment_google)
    and not exists (select 1 from user_roles u where u.shelter_id = p_shelter)
    and not exists (select 1 from audit_log a
                    where a.shelter_id = p_shelter and (a.actor is not null or a.table_name <> 'public_stat_switches'));
$$;

revoke execute on function audit_scaffold_shelter(uuid) from public, anon, authenticated;
