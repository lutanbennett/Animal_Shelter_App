-- consumer: none
-- SCHEMA half of backlog item #mtred: somewhere to hold a utility meter reading (opening, closing, units, the period it covers).
-- Decision file and the specification for the app half: docs/decisions/2026-12-10-meter-readings-schema.md.
--
-- NOTHING READS THIS YET (src/ is the app half's). Additive: no existing column, row or policy changes.
--
-- meter_readings: one row per reading pair. It hangs off the ACCOUNT (the meter over time; bill_accounts.account_ref is the meter number)
-- and OPTIONALLY off the bill that carried it (utility_bill_id, null for a property read between bills). A bill with no reading
-- simply has no row here, and one bill may have several rows (two meters). opening/closing/units are each nullable because the shelter's
-- history holds "8 units used" with no meter faces; a row must hold a closing reading or a unit count.
--
-- POLICIES resolve through has_permission(): read = bills.utilities or bills.sites, write = bills.utilities (the activity utility_bills
-- already asks, 0305). No new activity, no new card, no security definer function. Per-shelter as 0510 did: shelter_id defaults to
-- current_shelter_id() (0390) and gets 0392's three restrictive policies.
-- Re-runnable. To undo: drop table meter_readings.

create table if not exists public.meter_readings (
  id uuid primary key default gen_random_uuid(),
  shelter_id uuid not null default public.current_shelter_id() references public.shelters (id),
  account_id uuid not null references public.bill_accounts (id),
  utility_bill_id uuid references public.utility_bills (id) on delete set null,
  period_start date,
  period_end date not null,
  opening_reading numeric(14, 3) check (opening_reading is null or opening_reading >= 0),
  closing_reading numeric(14, 3) check (closing_reading is null or closing_reading >= 0),
  units_used numeric(14, 3) check (units_used is null or units_used >= 0),
  unit_label text check (unit_label is null or length(btrim(unit_label)) > 0),
  unit_rate numeric(12, 4) check (unit_rate is null or unit_rate >= 0),
  note text,
  added_by uuid not null default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  constraint meter_readings_has_value check (closing_reading is not null or units_used is not null),
  constraint meter_readings_period_order check (period_start is null or period_start <= period_end)
);

comment on table public.meter_readings is
  'One meter reading pair (0516). Hangs off the account (the meter); utility_bill_id is the bill that carried it, null for a read between bills.';
comment on column public.meter_readings.period_end is 'The date of the closing reading.';
comment on column public.meter_readings.period_start is 'The date of the opening reading. Null when not known.';
comment on column public.meter_readings.units_used is
  'Units consumed as BILLED. Stored, not derived: a meter can roll over or carry a multiplier, and some history has units with no meter faces.';
comment on column public.meter_readings.unit_label is 'kWh, m3 and so on. Null means take it from the bill kind.';
comment on column public.meter_readings.unit_rate is 'Price per unit when the bill states one. Null otherwise.';

create unique index if not exists meter_readings_account_end_key on public.meter_readings (account_id, period_end);
create index if not exists meter_readings_bill_idx on public.meter_readings (utility_bill_id);
create index if not exists meter_readings_shelter_idx on public.meter_readings (shelter_id);

-- A reading that names a bill must be for the bill's own account. Plain trigger, not definer; grants nothing.
create or replace function public.meter_reading_matches_bill()
  returns trigger
  language plpgsql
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
  return new;
end;
$$;
drop trigger if exists meter_readings_bill_account on public.meter_readings;
create trigger meter_readings_bill_account before insert or update on public.meter_readings
  for each row execute function public.meter_reading_matches_bill();

alter table public.meter_readings enable row level security;

drop policy if exists meter_readings_select_perm on public.meter_readings;
create policy meter_readings_select_perm on public.meter_readings for select to authenticated
  using ((select has_permission('bills.utilities', 'read')) or (select has_permission('bills.sites', 'read')));

drop policy if exists meter_readings_insert_perm on public.meter_readings;
create policy meter_readings_insert_perm on public.meter_readings for insert to authenticated
  with check ((select has_permission('bills.utilities')));

drop policy if exists meter_readings_update_perm on public.meter_readings;
create policy meter_readings_update_perm on public.meter_readings for update to authenticated
  using ((select has_permission('bills.utilities')))
  with check ((select has_permission('bills.utilities')));

drop policy if exists meter_readings_delete_perm on public.meter_readings;
create policy meter_readings_delete_perm on public.meter_readings for delete to authenticated
  using ((select has_permission('bills.utilities')));

revoke all on public.meter_readings from anon, authenticated, service_role;
grant select, insert, update, delete on public.meter_readings to authenticated;
grant all on public.meter_readings to service_role;

drop trigger if exists audit_meter_readings on public.meter_readings;
create trigger audit_meter_readings
  after insert or update or delete on public.meter_readings
  for each row execute function record_audit();

do $$
declare cmd text;
begin
  foreach cmd in array array['select','update','delete'] loop
    execute format('drop policy if exists %I on public.meter_readings', 'shelter_scope_' || cmd);
    execute format(
      'create policy %I on public.meter_readings as restrictive for %s to anon, authenticated using (public.is_trusted_caller() or shelter_id = public.current_shelter_id())',
      'shelter_scope_' || cmd, cmd);
  end loop;
end $$;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    drop policy if exists definer_all on public.meter_readings;
    create policy definer_all on public.meter_readings for all to rls_definer using (true) with check (true);
  end if;
end $$;

notify pgrst, 'reload schema';
