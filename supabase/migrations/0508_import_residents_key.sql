-- consumer: src/app/admin/setup/import/actions.ts
--
-- #bulku: 0507 raised a sentence where the repo's refusals raise a key (check-sql-refusal-keys.mjs). Same function, one line changed.
-- is 200 of them, so a failure on row 150 would leave 149 behind. This wraps the whole file in ONE function call, hence one transaction:
-- any row that raises rolls every earlier row back, which is what "nothing half-applied" needs.
--
-- SECURITY INVOKER, on purpose: it adds no access of its own. Each row goes through record_intake(), which asks has_permission('resident.register')
-- for the caller and writes under its own checks.
create or replace function import_residents(p_rows jsonb)
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  r jsonb;
  n integer := 0;
begin
  if jsonb_typeof(p_rows) is distinct from 'array' then
    raise exception 'import.rows_not_an_array' using errcode = '22023';
  end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    perform record_intake(
      p_name => r->>'name',
      p_intake_date => (r->>'intake_date')::date,
      p_thai_name => r->>'thai_name',
      p_species => r->>'species',
      p_breed => r->>'breed',
      p_sex => r->>'sex',
      p_estimated_age_years => nullif(r->>'estimated_age_years', '')::numeric,
      p_enclosure_id => nullif(r->>'enclosure_id', '')::uuid,
      p_notes => r->>'notes',
      p_size => (r->>'size')::resident_size,
      p_diet_id => (r->>'diet_id')::uuid,
      p_colour => r->>'colour'
    );
    n := n + 1;
  end loop;
  return n;
end;
$$;

revoke all on function import_residents(jsonb) from public, anon;
grant execute on function import_residents(jsonb) to authenticated, service_role;

notify pgrst, 'reload schema';
