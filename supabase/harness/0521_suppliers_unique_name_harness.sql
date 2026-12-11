-- Rollback harness for 0521_suppliers_unique_name_per_shelter.sql. Dev only. Success is the HARNESS-OK message, raised on purpose so nothing commits.
--   node scripts/run-harness.mjs supabase/harness/0521_suppliers_unique_name_harness.sql
--
-- Asserts what the index claims, against real rows rather than by reading the DDL:
--   1. the same name twice on ONE shelter is refused;
--   2. case and surrounding spaces do not make it a different name;
--   3. the SAME name on a DIFFERENT shelter is allowed - the whole point of per-shelter uniqueness;
--   4. a supplier with NO shelter cannot exist at all (0397's NOT NULL), which is why no `nulls not distinct` is needed;
--   5. an ARCHIVED row still holds its name, which is the deliberate choice recorded in the migration;
--   6. a genuinely different name on the same shelter is still allowed, so the index is not simply blocking everything.
begin;

create function pg_temp.ins(s uuid, n text, archived boolean default false) returns int language plpgsql as $f$
declare r int;
begin
  begin
    insert into suppliers (name, shelter_id, archived_at) values (n, s, case when archived then now() else null end);
    r := 1;
  exception when unique_violation then
    r := 0;
  end;
  return r;
end $f$;

do $h$
declare
  s_a uuid; s_b uuid;
  v int;
begin
  -- Two real shelters to test across. Created here and rolled back with everything else.
  insert into shelters (key, name) values ('h521-a', 'Harness shelter A') returning id into s_a;
  insert into shelters (key, name) values ('h521-b', 'Harness shelter B') returning id into s_b;

  -- 1. the first one goes in
  v := pg_temp.ins(s_a, 'Harness Makro');
  if v <> 1 then raise exception 'the FIRST supplier was refused, so this harness proves nothing about the second'; end if;

  -- 2. the same name again on the same shelter is refused
  v := pg_temp.ins(s_a, 'Harness Makro');
  if v <> 0 then raise exception 'a duplicate name was ACCEPTED on one shelter: the index is not doing its job'; end if;

  -- 3. case and spaces do not make it a new supplier
  v := pg_temp.ins(s_a, '  harness makro ');
  if v <> 0 then raise exception 'case/space folding failed: "  harness makro " was accepted alongside "Harness Makro"'; end if;

  -- 4. the same name on ANOTHER shelter is fine, which is what per-shelter means
  v := pg_temp.ins(s_b, 'Harness Makro');
  if v <> 1 then raise exception 'shelter B was refused its own Harness Makro: the index is global, not per shelter'; end if;

  -- 5. a different name on the same shelter is still fine
  v := pg_temp.ins(s_a, 'Harness Lotus');
  if v <> 1 then raise exception 'a genuinely different name was refused on shelter A'; end if;

  -- 6. there is no such thing as a supplier with no shelter: 0397 made shelter_id NOT NULL, which is why this index
  -- needs no `nulls not distinct`. Asserted rather than assumed - the first version of this harness tried to insert a
  -- null-shelter row and the database refused it, which is how the clause was found to be unnecessary.
  begin
    insert into suppliers (name, shelter_id) values ('Harness Unscoped', null);
    raise exception 'a supplier was created with NO shelter: shelter_id is no longer NOT NULL, so this index DOES need nulls not distinct after all';
  exception when not_null_violation then
    null;  -- expected
  end;

  -- 7. an archived row still holds its name
  v := pg_temp.ins(s_b, 'Harness Archived', true);
  if v <> 1 then raise exception 'the archived row could not be created'; end if;
  v := pg_temp.ins(s_b, 'harness archived');
  if v <> 0 then raise exception 'an ARCHIVED name was reusable: the index must cover archived rows, by the decision recorded in 0521'; end if;

  raise exception 'HARNESS-OK: one name per shelter, folded for case and spaces; a different shelter keeps its own row; a shelterless supplier cannot exist; an archived name stays taken; a different name is still allowed';
end $h$;

rollback;
