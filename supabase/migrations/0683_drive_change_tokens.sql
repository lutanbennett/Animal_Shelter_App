-- consumer: src/lib/drive-links/run.ts, src/app/management/drive-links/page.tsx, worker/uat-refresh-plan.mjs
--
-- #stkjb t6. The nightly dead link job asks Drive only what changed since last time (changes.list), not about every id.
--   drive_change_tokens: one row a shelter, the place in that account's change list. Service role only.
--     credential: a fingerprint of the Google connection the token belongs to; another connection starts again.
--     baseline_done: false until one full pass (the 0666 parts) has run since the token was taken.
--   drive_link_checks.changes_checked_at: when the change list was last read to its end.
--   record_drive_changes(): files now gone come off the size ledger and every record holding one is listed as dead;
--     files back from the bin come off that list.
--   Grants nothing to anyone. Re-runnable.
-- TO UNDO: drop record_drive_changes(), drive_change_tokens and drive_link_checks.changes_checked_at.

create table if not exists public.drive_change_tokens (
  shelter_id uuid primary key default public.current_shelter_id() references public.shelters (id) on delete cascade,
  page_token text not null,
  credential text not null,
  baseline_done boolean not null default false,
  -- When the list was last read to its end (or the token taken).
  caught_up_at timestamptz not null default now()
);
comment on table public.drive_change_tokens is 'Where the nightly dead link job has got to in a shelter''s Drive change list (0683, #stkjb).';

alter table public.drive_change_tokens enable row level security;
revoke all on public.drive_change_tokens from anon, authenticated, service_role;
grant select, insert, update, delete on public.drive_change_tokens to service_role;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    grant select, insert, update, delete on public.drive_change_tokens to rls_definer;
    drop policy if exists definer_all on public.drive_change_tokens;
    create policy definer_all on public.drive_change_tokens for all to rls_definer using (true) with check (true);
  end if;
end $$;

alter table public.drive_link_checks add column if not exists changes_checked_at timestamptz;

-- p_gone: [{drive_id, answer}] ('404' or 'trashed'). p_back: ids Drive now shows as not in the bin.
-- p_token: where to start next time. p_done: the list was read to its end.
create or replace function public.record_drive_changes(p_shelter uuid, p_gone jsonb, p_back text[], p_token text, p_done boolean)
  returns jsonb
  language plpgsql security invoker set search_path = public
as $$
declare
  v_ids text[] := array(select g ->> 'drive_id' from jsonb_array_elements(coalesce(p_gone, '[]'::jsonb)) g);
  v_removed int := 0;
  v_dead int := 0;
begin
  delete from drive_dead_links d
   where d.shelter_id = p_shelter and (d.dead_drive_id = any(v_ids) or d.dead_drive_id = any(coalesce(p_back, '{}')));
  if cardinality(v_ids) > 0 then
    delete from drive_file_sizes f where f.shelter_id = p_shelter and f.drive_file_id = any(v_ids);
    get diagnostics v_removed = row_count;
    insert into drive_dead_links (shelter_id, table_name, column_name, row_id, dead_drive_id, kind, answer)
    select p_shelter, x.table_name, x.column_name, x.row_id, x.drive_id, 'app_link', g ->> 'answer'
      from drive_ids_stored(p_shelter) x
      join jsonb_array_elements(p_gone) g on g ->> 'drive_id' = x.drive_id
     where x.table_name <> 'drive_file_sizes';
    get diagnostics v_dead = row_count;
  end if;
  update drive_change_tokens t
     set page_token = p_token, caught_up_at = case when p_done then now() else t.caught_up_at end
   where t.shelter_id = p_shelter;
  if p_done then
    update drive_link_checks c set changes_checked_at = now() where c.shelter_id = p_shelter;
  end if;
  return jsonb_build_object('dead', v_dead, 'removed', v_removed);
end $$;

revoke all on function public.record_drive_changes(uuid, jsonb, text[], text, boolean) from public, anon, authenticated;
grant execute on function public.record_drive_changes(uuid, jsonb, text[], text, boolean) to service_role;

notify pgrst, 'reload schema';
