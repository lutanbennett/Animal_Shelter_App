-- consumer: scripts/remove-shelter.mjs
--
-- #tstrm. Lutan, 2026-12-02: the audit rows of OUR OWN test shelters may go ("Yes, remove them"), and, asked how, 2026-12-02:
-- "yes narrow it" (the guard function, for shelters proved to be inert scaffolding). docs/decisions/2026-12-02-audit-row-scope.md.
--
-- audit_log stays append-only for every row. The trigger audit_log_no_update_delete and the truncate trigger are NOT touched
-- (not dropped, not disabled, not recreated). What changes is the body of audit_log_refuse_change(): for a ROW-level DELETE it now
-- returns instead of raising, but only when audit_scaffold_shelter(old.shelter_id) is true. UPDATE and TRUNCATE are refused exactly
-- as before, for everyone, and so is DELETE for every other row. No flag, setting or role can switch the exception on: the
-- predicate reads only stored rows.
--
-- A shelter is scaffolding when ALL hold (read inside the database, never supplied by a caller):
--   1. it is archived (archived_at set), is not a trial (is_trial false, trial_started_at null), and is not `lanna`;
--   2. no login holds a role in it (user_roles);
--   3. EVERY audit_log row for it has a null actor and comes from public_stat_switches (what a shelter's seeding writes).
-- A real shelter that left has resident/contact history and human actors, so (3) fails; a #sndpt trial fails (1) and (3).
--
-- Re-runnable. TO UNDO: restore the 0121 body of audit_log_refuse_change() and drop function audit_scaffold_shelter(uuid).

create or replace function audit_scaffold_shelter(p_shelter uuid)
returns boolean
language sql
stable
set search_path = public
as $$
  select p_shelter is not null
    and exists (select 1 from shelters s
                where s.id = p_shelter and s.archived_at is not null and not s.is_trial
                  and s.trial_started_at is null and s.key <> 'lanna')
    and not exists (select 1 from user_roles u where u.shelter_id = p_shelter)
    and not exists (select 1 from audit_log a
                    where a.shelter_id = p_shelter and (a.actor is not null or a.table_name <> 'public_stat_switches'));
$$;

revoke execute on function audit_scaffold_shelter(uuid) from public, anon, authenticated;

create or replace function audit_log_refuse_change()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'DELETE' and tg_level = 'ROW' and audit_scaffold_shelter(old.shelter_id) then
    return old;
  end if;
  raise exception 'audit_log is append-only: % is not allowed', tg_op
    using errcode = 'insufficient_privilege';
end;
$$;

revoke execute on function audit_log_refuse_change() from public, anon, authenticated;
