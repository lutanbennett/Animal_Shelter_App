-- consumer: none. A one-off data removal, not a schema change.
--
-- #tstrm. Lutan asked repeatedly for the two test shelters on production to be REMOVED, not archived:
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
-- THE ORDER BELOW IS NOT ARBITRARY. Five production dry runs, each inside a rollback, each refusing for
-- a different reason, produced it. Keep it:
--   1. EVERY trigger is stood down FIRST, before a single row is deleted. Postgres refuses ALTER TABLE
--      on a table that already has pending trigger events, so disabling them midway fails with 55006.
--   2. The shelter-scoped tables are cleared in PASSES, so their foreign keys decide the order rather
--      than a hand-kept list that the next key would break.
--   3. The audit rows go BEFORE the shelter: audit_log.shelter_id is a foreign key to shelters.
--   4. The shelter rows last.
-- Everything is re-enabled in the same block, and a final assertion refuses to finish if any trigger in
-- public is left disabled. If anything raises, the whole file rolls back and no trigger is left off:
-- the runner wraps each file in its own transaction.
--
-- Re-runnable: after it has run the two shelters are gone and the block returns early.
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

  -- 1. Stand every user trigger in public down, BEFORE any delete. Internal triggers are left alone,
  --    so foreign keys are still enforced throughout: this removes the guards and the audit writers,
  --    not the referential checks. Doing it here rather than midway is what avoids 55006.
  for v_tbl in
    select n.nspname as s, c.relname as t, tg.tgname as g
    from pg_trigger tg
    join pg_class c on c.oid = tg.tgrelid
    join pg_namespace n on n.oid = c.relnamespace
    where not tg.tgisinternal and n.nspname = 'public' and tg.tgenabled <> 'D'
    order by c.relname, tg.tgname
  loop
    execute format('alter table %I.%I disable trigger %I', v_tbl.s, v_tbl.t, v_tbl.g);
  end loop;

  -- 2. Every public table carrying shelter_id, read from the catalogue rather than hard-coded, in
  --    PASSES so the foreign keys decide the order. A table that cannot go yet is retried next pass;
  --    each pass must clear at least one or the loop raises, so a genuine cycle fails loudly.
  for v_pass in 1 .. 10 loop
    v_left := 0;
    for v_tbl in
      select c.table_schema as s, c.table_name as t
      from information_schema.columns c
      join information_schema.tables ti
        on ti.table_schema = c.table_schema and ti.table_name = c.table_name and ti.table_type = 'BASE TABLE'
      where c.table_schema = 'public' and c.column_name = 'shelter_id'
        and c.table_name not in ('audit_log', 'shelters')
      order by c.table_name
    loop
      begin
        execute format('delete from %I.%I where shelter_id = any($1)', v_tbl.s, v_tbl.t) using v_ids;
        get diagnostics v_n = row_count;
        if v_n > 0 then raise notice '0465:   %: % row(s) (pass %)', v_tbl.t, v_n, v_pass; end if;
      exception when foreign_key_violation then
        v_left := v_left + 1;
      end;
    end loop;
    exit when v_left = 0;
    if v_pass = 10 then
      raise exception '0465: % table(s) still could not be cleared after 10 passes', v_left;
    end if;
  end loop;

  -- 3. The audit history, BEFORE the shelter it points at.
  delete from public.audit_log where shelter_id = any(v_ids);
  get diagnostics v_n = row_count;
  raise notice '0465:   audit_log: % row(s)', v_n;

  -- 4. The shelters themselves.
  delete from public.shelters where id = any(v_ids);
  get diagnostics v_n = row_count;
  raise notice '0465:   shelters: % row(s)', v_n;

  -- 5. Put every trigger back.
  for v_tbl in
    select n.nspname as s, c.relname as t, tg.tgname as g
    from pg_trigger tg
    join pg_class c on c.oid = tg.tgrelid
    join pg_namespace n on n.oid = c.relnamespace
    where not tg.tgisinternal and n.nspname = 'public' and tg.tgenabled = 'D'
    order by c.relname, tg.tgname
  loop
    execute format('alter table %I.%I enable trigger %I', v_tbl.s, v_tbl.t, v_tbl.g);
  end loop;

  if exists (select 1 from public.shelters where key in ('test123', 'test555')) then
    raise exception '0465: a test shelter survived the removal';
  end if;
  if exists (select 1 from public.audit_log where shelter_id = any(v_ids)) then
    raise exception '0465: audit rows survived the removal';
  end if;
  if exists (
    select 1 from pg_trigger tg
    join pg_class c on c.oid = tg.tgrelid
    join pg_namespace n on n.oid = c.relnamespace
    where not tg.tgisinternal and n.nspname = 'public' and tg.tgenabled = 'D'
  ) then
    raise exception '0465: a trigger was left disabled';
  end if;
end $$;
