-- consumer: none
-- #cbcch t2. The values on a blood test report as separate rows, so they can be compared and charted: one row per printed value per
-- blood_tests row. SCHEMA ONLY: the form (t3), the loader (t4) and the charts (t5) come later. docs/decisions/2026-12-29-blood-test-values.md.
--   * Not tied to CBC. The panel is the parent blood test's type, so kidney, liver and urine rows need no new table.
--   * analyte is the one name a line is charted under (HCT and PCV both 'haematocrit'); printed_name keeps what the report said.
--   * A blank stays null, never guessed. Unit and normal range are the ones printed on THAT report.
--   * One row per analyte AND unit, so a white cell printed as both a percentage and a count keeps both.
--   * value_source: 'typed' by a person or 'extracted' by a model. No default, the writer must say. An extraction never replaces a
--     typed row (trigger below), whoever writes (docs/decisions/2026-12-14-document-first.md).
--   * Read and written by medical.blood_tests, the card activity blood_tests' own policies ask. No new card.
-- Re-runnable. To undo, in a new file: drop table public.blood_test_values; drop function public.blood_test_values_guard().

create table if not exists public.blood_test_values (
  id uuid primary key default gen_random_uuid(),
  shelter_id uuid not null default public.current_shelter_id() references public.shelters (id),
  blood_test_id uuid not null references public.blood_tests (id) on delete cascade,
  analyte text not null check (analyte ~ '^[a-z0-9_]+$'),
  printed_name text,
  value numeric,
  -- '<' or '>' when the report prints a limit ("<0.1"); value then holds the limit.
  qualifier text check (qualifier in ('<', '>')),
  -- A result that is not a number ("negative", "trace").
  value_text text,
  unit text check (btrim(unit) <> ''),
  range_low numeric,
  range_high numeric,
  -- The range as printed, when low and high cannot say it.
  range_text text,
  value_source text not null check (value_source in ('typed', 'extracted')),
  read_by_model text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
comment on table public.blood_test_values is
  'One printed value of a blood test report (0657): value, unit and that report''s normal range. A blank is null, never guessed.';
comment on column public.blood_test_values.analyte is 'The name the line is compared and charted under, whatever the lab calls it.';
comment on column public.blood_test_values.value_source is 'typed by a person, or extracted by a model. An extraction never replaces a typed row.';

create unique index if not exists blood_test_values_one_per_line
  on public.blood_test_values (blood_test_id, analyte, coalesce(unit, ''));
create index if not exists blood_test_values_shelter_idx on public.blood_test_values (shelter_id);

create or replace function public.blood_test_values_guard() returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' then
    -- As 0320: nothing is deleted from a closed record. A cascade finds no parent here; the parent's own lock has already spoken.
    if not public.deceased_lock_bypassed() and exists (
      select 1 from public.blood_tests b where b.id = old.blood_test_id and public.resident_is_deceased(b.resident_id)
    ) then
      raise exception 'This resident is deceased — their record is read-only.' using errcode = 'restrict_violation';
    end if;
    return old;
  end if;
  if tg_op = 'INSERT' or new.blood_test_id is distinct from old.blood_test_id or new.shelter_id is distinct from old.shelter_id then
    if not exists (select 1 from public.blood_tests b where b.id = new.blood_test_id and b.shelter_id = new.shelter_id) then
      raise exception 'blood_test_value_wrong_shelter' using errcode = '23514';
    end if;
  end if;
  if tg_op = 'UPDATE' and old.value_source = 'typed' and new.value_source = 'extracted' then
    return old;
  end if;
  return new;
end $$;
drop trigger if exists blood_test_values_guard on public.blood_test_values;
create trigger blood_test_values_guard before insert or update or delete on public.blood_test_values
  for each row execute function public.blood_test_values_guard();

alter table public.blood_test_values enable row level security;
revoke all on public.blood_test_values from anon, authenticated, service_role;
grant select, insert, update, delete on public.blood_test_values to authenticated;
grant all on public.blood_test_values to service_role;

drop policy if exists blood_test_values_select_perm on public.blood_test_values;
create policy blood_test_values_select_perm on public.blood_test_values for select to authenticated
  using ((select has_permission('medical.blood_tests', 'read')));
drop policy if exists blood_test_values_insert_perm on public.blood_test_values;
create policy blood_test_values_insert_perm on public.blood_test_values for insert to authenticated
  with check ((select has_permission('medical.blood_tests')));
drop policy if exists blood_test_values_update_perm on public.blood_test_values;
create policy blood_test_values_update_perm on public.blood_test_values for update to authenticated
  using ((select has_permission('medical.blood_tests')))
  with check ((select has_permission('medical.blood_tests')));
drop policy if exists blood_test_values_delete_perm on public.blood_test_values;
create policy blood_test_values_delete_perm on public.blood_test_values for delete to authenticated
  using ((select has_permission('medical.blood_tests')));

drop trigger if exists audit_blood_test_values on public.blood_test_values;
create trigger audit_blood_test_values after insert or update or delete on public.blood_test_values
  for each row execute function record_audit();

do $$
declare cmd text;
begin
  foreach cmd in array array['select','update','delete'] loop
    execute format('drop policy if exists %I on public.blood_test_values', 'shelter_scope_' || cmd);
    execute format(
      'create policy %I on public.blood_test_values as restrictive for %s to anon, authenticated using (public.is_trusted_caller() or shelter_id = public.current_shelter_id())',
      'shelter_scope_' || cmd, cmd);
  end loop;
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    drop policy if exists definer_all on public.blood_test_values;
    create policy definer_all on public.blood_test_values for all to rls_definer using (true) with check (true);
  end if;
end $$;

notify pgrst, 'reload schema';
