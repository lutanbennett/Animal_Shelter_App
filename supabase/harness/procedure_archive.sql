-- #pgfx4 t5 (0688): the archive columns on procedures and their consistency check. Rolls back.
-- Run: node scripts/run-harness.mjs supabase/harness/procedure_archive.sql   (passes by raising 'HARNESS OK procedure archive')
-- Proves nothing about anon or card scoping: it sends no claims (is_trusted_caller() is true); the app's card gates are
-- asked in the actions, and the update policy is 0264's, unchanged.
begin;
do $$
declare p uuid; failed boolean; n int;
begin
  select id into p from public.procedures where archived_at is null limit 1;
  if p is null then raise exception 'no live procedure on this database to test against'; end if;
  select count(*) into n from public.procedures where archived_at is not null or archived_by is not null or archive_reason is not null;
  -- Nothing back-filled: only rows archived through the app carry values.
  failed := false;
  begin
    update public.procedures set archive_reason = 'x' where id = p;
  exception when check_violation then failed := true;
  end;
  if not failed then raise exception 'a reason without archived_at was accepted'; end if;
  update public.procedures set archived_at = now(), archive_reason = 'wrong resident' where id = p;
  if (select archive_reason from public.procedures where id = p) <> 'wrong resident' then raise exception 'reason did not round-trip'; end if;
  update public.procedures set archived_at = null, archived_by = null, archive_reason = null where id = p;
  if (select archived_at from public.procedures where id = p) is not null then raise exception 'restore did not clear'; end if;
  raise exception 'HARNESS OK procedure archive (% rows archived before)', n;
end $$;
rollback;
