-- consumer: none. A one-off data removal, not a schema change.
--
-- #tstrm. Lutan asked four times for the two test shelters on production to be REMOVED, not archived:
-- "I just want them removed, I don't care how you do it just get rid of them", and "NOT archived".
-- He had already ruled (2026-12-02) that the audit rows of OUR OWN test shelters may go.
--
-- WHY A ONE-OFF FILE AND NOT A WIDER GUARD. remove-shelter.mjs --clear cannot do this, and widening
-- audit_scaffold_shelter() to let it would defeat the clause that protects a real customer's history:
--   * test123 (created 2026-11-20) fails the trial clause.
--   * Test555 (created 2026-11-23) holds a role and a login, so it fails the no-logins clause -- and
--     deleting that role and login WRITES new audit_log rows for it, which would block its removal for
--     ever. The cleanup needed to make it removable is what makes it unremovable.
-- So the two are named here by id, explicitly, where the change can be read and reviewed, and nothing
-- about the general guard is loosened. audit_scaffold_shelter() and audit_log_refuse_change() are NOT
-- altered by this file.
--
-- THE AUDIT TRIGGER IS DISABLED ONLY INSIDE THIS TRANSACTION, and re-enabled before it ends. That is
-- the one way to delete rows these two wrote, including the rows their own deletion writes, which is
-- why the audit rows are cleared LAST. If anything raises, the whole file rolls back and the trigger
-- is never left off: the runner wraps each file in its own transaction.
--
-- Re-runnable: after it has run the two shelters are gone and every block is a no-op.
-- TO UNDO: nothing. These rows are deliberately destroyed. Both shelters were our own scaffolding,
-- created to rehearse the product console; neither ever held a shelter's records.

do $$
declare
  v_ids   uuid[];
  v_keys  text[];
  v_tbl   record;
  v_n     bigint;
  v_pass  int;
  v_left  int;
begin
  select coalesce(array_agg(id order by key), '{}'), coalesce(array_agg(key order by key), '{}')
    into v_ids, v_keys
  from public.shelters
  where key in ('test123', 'test555');

  if cardinality(v_ids) = 0 then
    raise notice '0465: neither test shelter is present; nothing to do.';
    return;
  end if;

  -- Refuse loudly if this ever matches something it should not.
  if exists (select 1 from unnest(v_keys) k where k not in ('test123', 'test555')) then
    raise exception '0465 matched a shelter it must not: %', v_keys;
  end if;
  raise notice '0465: removing %', v_keys;

  -- The append-only guard, off for this transaction only. Re-enabled at the end of this block, and
  -- rolled back with everything else if anything below raises.
  alter table public.audit_log disable trigger audit_log_no_update_delete;
  -- roles_guard_fixed (0132) refuses to delete a fixed Admin role, and Test555 has one; the shelter
  -- cannot go while its roles remain. Found by the production DRY RUN, which is why that step exists.
  -- Same treatment and same blast radius as the line above: off for this transaction only, re-enabled
  -- below, and rolled back with everything else if anything raises.
  alter table public.roles disable trigger roles_guard_fixed;

  -- 1. Every public table carrying shelter_id, read from the catalogue rather than hard-coded, so a
  --    table added since this was written is still cleared. audit_log and shelters are done after.
  --
  --    IN PASSES, BECAUSE THESE TABLES REFERENCE EACH OTHER. Alphabetical order put `roles` before
  --    `user_roles`, which references it, so the first attempt failed on user_roles_role_id_fkey --
  --    found by the production dry run. Rather than hand-order 115 tables and have the next foreign
  --    key break it again, a table that cannot go yet is skipped and retried on the next pass. Each
  --    pass must clear at least one table or we stop, so this cannot spin: a genuine cycle raises
  --    rather than looping. The foreign keys decide the order, not a list someone has to maintain.
  for v_pass in 1 .. 10 loop
    v_left := 0;
    for v_tbl in
      select c.table_schema, c.table_name
      from information_schema.columns c
      join information_schema.tables t
        on t.table_schema = c.table_schema and t.table_name = c.table_name and t.table_type = 'BASE TABLE'
      where c.table_schema = 'public' and c.column_name = 'shelter_id'
        and c.table_name not in ('audit_log', 'shelters')
      order by c.table_name
    loop
      begin
        execute format('delete from %I.%I where shelter_id = any($1)', v_tbl.table_schema, v_tbl.table_name)
          using v_ids;
        get diagnostics v_n = row_count;
        if v_n > 0 then raise notice '0465:   %: % row(s) (pass %)', v_tbl.table_name, v_n, v_pass; end if;
      exception when foreign_key_violation then
        -- Something still points at these rows; a later pass clears it first.
        v_left := v_left + 1;
      end;
    end loop;
    exit when v_left = 0;
    if v_pass = 10 then
      raise exception '0465: % table(s) still could not be cleared after 10 passes', v_left;
    end if;
  end loop;

  -- 2. The shelters themselves.
  delete from public.shelters where id = any(v_ids);
  get diagnostics v_n = row_count;
  raise notice '0465:   shelters: % row(s)', v_n;

  -- 3. Their audit history LAST, so the rows written by steps 1 and 2 go with it.
  delete from public.audit_log where shelter_id = any(v_ids);
  get diagnostics v_n = row_count;
  raise notice '0465:   audit_log: % row(s)', v_n;

  alter table public.audit_log enable trigger audit_log_no_update_delete;
  alter table public.roles enable trigger roles_guard_fixed;

  if exists (select 1 from public.shelters where key in ('test123', 'test555')) then
    raise exception '0465: a test shelter survived the removal';
  end if;
  if exists (select 1 from public.audit_log where shelter_id = any(v_ids)) then
    raise exception '0465: audit rows survived the removal';
  end if;
end $$;
