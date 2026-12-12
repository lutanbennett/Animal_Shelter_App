-- consumer: src/app/bills/list/actions.ts, src/app/bills/list/page.tsx, src/app/bills/utilities/page.tsx
-- #bdsln step 2: meter readings hang off a bill LINE, and the bill screen can name an animal on a treatment line.
-- Additive: utility_bill_id stays until step 9. Re-runnable.

alter table public.meter_readings add column if not exists bill_line_id uuid references public.bill_lines (id) on delete set null;
comment on column public.meter_readings.bill_line_id is 'The bill line that carried this reading. Null for a read between bills.';
create index if not exists meter_readings_line_idx on public.meter_readings (bill_line_id);

create or replace function public.meter_reading_matches_bill()
  returns trigger
  language plpgsql
  set search_path = public
as $$
declare
  v_account uuid;
begin
  if new.utility_bill_id is not null then
    select account_id into v_account from utility_bills where id = new.utility_bill_id;
    if v_account is not null and v_account <> new.account_id then
      raise exception 'This reading is for a different account than the bill it is attached to.';
    end if;
  end if;
  if new.bill_line_id is not null then
    select account_id into v_account from bill_lines where id = new.bill_line_id;
    if v_account is distinct from new.account_id then
      raise exception 'This reading is for a different account than the bill it is attached to.';
    end if;
  end if;
  return new;
end;
$$;

drop policy if exists meter_readings_select_perm on public.meter_readings;
create policy meter_readings_select_perm on public.meter_readings for select to authenticated
  using ((select has_permission('bills.all')) or (select has_permission('bills.utilities', 'read')) or (select has_permission('bills.sites', 'read')));
drop policy if exists meter_readings_insert_perm on public.meter_readings;
create policy meter_readings_insert_perm on public.meter_readings for insert to authenticated
  with check ((select has_permission('bills.all')));
drop policy if exists meter_readings_update_perm on public.meter_readings;
create policy meter_readings_update_perm on public.meter_readings for update to authenticated
  using ((select has_permission('bills.all')))
  with check ((select has_permission('bills.all')));
drop policy if exists meter_readings_delete_perm on public.meter_readings;
create policy meter_readings_delete_perm on public.meter_readings for delete to authenticated
  using ((select has_permission('bills.all')));

-- A treatment line names an animal, and the Bills card does not open the resident record. Names only, this shelter only.
create or replace function public.bill_animal_picker()
  returns table (id uuid, name text, thai_name text)
  language sql
  stable
  security definer
  set search_path = public
as $$
  select r.id, r.name, r.thai_name from residents r
   where (select has_permission('bills.all')) and r.shelter_id = current_shelter_id()
   order by r.name;
$$;
revoke all on function public.bill_animal_picker() from public, anon;
grant execute on function public.bill_animal_picker() to authenticated, service_role;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.bill_animal_picker() owner to rls_definer;
  end if;
end $$;

notify pgrst, 'reload schema';
