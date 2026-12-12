-- consumer: src/app/bills/settings/actions.ts, src/app/bills/settings/page.tsx, src/lib/permissions/cards.ts, src/lib/permissions/catalogue.ts, src/app/management/expenses/page.tsx
-- #bdsln step 1, part 2 of 2: one bill path. docs/decisions/2026-12-12-one-bill-path-layout.md, and the answers on the item,
-- which outrank it. Additive: the old bill tables are untouched and dropped in step 9.
--
--   bills, bill_lines     every row is a FINAL bill. Unreviewed and rejected entries stay in bills_inbox and never reach these.
--   save_bill()           the only writer. Lines over the total are refused, lines under it add one Unallocated line.
--   bills.all             the one Bills activity, granted by the bills and correct_bills cards. Nothing is taken from anyone.
--   bill_kinds.vat_rule   the VAT PRESET of a line's VAT applicable tick. A line's price INCLUDES VAT.
--   bills_inbox           the columns recorded-then-reviewed and reject-but-keep need, plus room for prefilled fields.
--   expense_report and its two siblings read the old tables AND the new ones.
-- Refusals are keys (src/lib/i18n). String literals carry no semicolon and no double dash (check-migration-grants.mjs).
-- Re-runnable.

-- record_audit() stamps the shared catalogue rows from the request's shelter header (0402), so give it the first shelter.
select set_config('request.headers', json_build_object('x-shelter-id', (select id::text from shelters order by created_at, id limit 1))::text, true);

-- ---------------------------------------------------------------------------
-- 1. The activity and the cards
-- ---------------------------------------------------------------------------
insert into permission_activities (key, kind, area, sort)
values ('bills.all', 'yesno', 'maintenance', 104)
on conflict (key) do update set kind = excluded.kind, area = excluded.area, sort = excluded.sort;

insert into card_grants (card, activity, level) values
  ('bills', 'bills.all', 2),
  ('correct_bills', 'bills.all', 2)
on conflict (card, activity) do update set level = excluded.level;

select set_config('request.headers', '', true);

-- ---------------------------------------------------------------------------
-- 2. VAT preset per kind, and the hidden unallocated kind (archived, so no picker offers it)
-- ---------------------------------------------------------------------------
-- Existing kinds take 'none' (no preset) except the three Lutan stated a rule for. The default is then dropped, so a new
-- kind cannot be saved without saying.
do $$
declare s record;
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'bill_kinds' and column_name = 'vat_rule') then
    alter table public.bill_kinds add column vat_rule text not null default 'none';
    for s in select id from public.shelters loop
      perform set_config('request.headers', json_build_object('x-shelter-id', s.id::text)::text, true);
      update public.bill_kinds set vat_rule = case key when 'food' then 'exempt' when 'medicine' then 'medication' else 'vat' end
       where shelter_id = s.id and key in ('food', 'medicine', 'vet_appointment');
    end loop;
    alter table public.bill_kinds alter column vat_rule drop default;
  end if;
  for s in select id from public.shelters loop
    perform set_config('request.headers', json_build_object('x-shelter-id', s.id::text)::text, true);
    insert into public.bill_kinds (key, label, sort, vat_rule, archived_at, shelter_id)
    values ('unallocated', 'Unallocated', 910, 'none', now(), s.id)
    on conflict (shelter_id, key) do nothing;
  end loop;
  perform set_config('request.headers', '', true);
end $$;

alter table public.bill_kinds drop constraint if exists bill_kinds_vat_rule_known;
alter table public.bill_kinds add constraint bill_kinds_vat_rule_known check (vat_rule in ('vat', 'exempt', 'medication', 'none'));
comment on column public.bill_kinds.vat_rule is
  'What the VAT applicable tick on a line of this kind starts as: vat (ticked), exempt (not), medication (ticked only when the supplier also provides vet treatment), none (not, decide each time). It presets only and the person can change it.';

-- A new shelter gets the same kinds with the same presets, and its own hidden unallocated kind. 0419's body otherwise.
create or replace function public.seed_shelter_defaults(p_shelter uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_hdr text;
begin
  if not public.is_product_admin() then raise exception 'product admin only' using errcode = '42501'; end if;
  if (select auth.jwt() ->> 'aal') is distinct from 'aal2' then raise exception 'second step (aal2) required' using errcode = '42501'; end if;
  if not exists (select 1 from public.shelters where id = p_shelter) then raise exception 'no such shelter' using errcode = '22023'; end if;
  -- 0419: the shelter-scope policies read the x-shelter-id request header. A product administrator's request names no shelter, or another one,
  -- so every write below was refused. Scope this call (this transaction only) to the shelter being set up, after the checks above.
  v_hdr := current_setting('request.headers', true);
  perform set_config('request.headers', json_build_object('x-shelter-id', p_shelter::text)::text, true);

  insert into public.site_pages (slug, title, body, shelter_id) values
    ('our-story', 'Our story', '', p_shelter),
    ('how-to-adopt', 'How adoption works', '', p_shelter),
    ('foster', 'Foster with us', '', p_shelter),
    ('volunteer', 'Volunteer with us', '', p_shelter),
    ('donate', 'Donate', '', p_shelter),
    ('international-adoption', 'International adoption', '', p_shelter),
    ('shelter-friends-join', 'Become a Shelter Friend', '', p_shelter),
    ('about', 'About & visiting us', '', p_shelter)
  on conflict (shelter_id, slug) do nothing;

  insert into public.public_stat_switches (key, shelter_id) values
    ('in_care', p_shelter), ('adopted_this_year', p_shelter), ('in_foster', p_shelter), ('in_treatment', p_shelter)
  on conflict (shelter_id, key) do nothing;

  insert into public.bill_kinds (key, label, sort, vat_rule, shelter_id) values
    ('vet_appointment', 'Vet appointment', 10, 'vat', p_shelter), ('food', 'Food', 20, 'exempt', p_shelter), ('medicine', 'Medicine', 30, 'medication', p_shelter),
    ('maintenance', 'Maintenance', 40, 'none', p_shelter), ('materials', 'Materials and equipment', 50, 'none', p_shelter),
    ('cleaning_products', 'Cleaning products', 60, 'none', p_shelter), ('utilities', 'Utilities', 70, 'none', p_shelter), ('other', 'Other', 900, 'none', p_shelter)
  on conflict (shelter_id, key) do nothing;
  insert into public.bill_kinds (key, label, sort, vat_rule, archived_at, shelter_id)
    values ('unallocated', 'Unallocated', 910, 'none', now(), p_shelter)
  on conflict (shelter_id, key) do nothing;
  insert into public.bill_kinds (key, label, sort, vat_rule, parent_id, shelter_id)
  select v.key, v.label, v.sort, 'none', par.id, p_shelter
    from (values ('utility_water', 'Water', 10), ('utility_electricity', 'Electricity', 20), ('utility_internet', 'Internet', 30),
                 ('utility_phone', 'Phone', 40), ('utility_gas', 'Gas', 50), ('utility_waste', 'Waste', 60)) as v(key, label, sort)
    join public.bill_kinds par on par.shelter_id = p_shelter and par.key = 'utilities'
  on conflict (shelter_id, key) do nothing;

  insert into public.frequency (label, doses_per_day, interval_count, interval_unit, shelter_id) values
    ('Once daily', 1, null, null, p_shelter), ('Twice daily', 2, null, null, p_shelter), ('Three times daily', 3, null, null, p_shelter),
    ('Every 8 hours', 3, null, null, p_shelter), ('Every 12 hours', 2, null, null, p_shelter), ('As needed', null, null, null, p_shelter),
    ('Every other day', null, 2, 'day', p_shelter), ('Weekly', null, 1, 'week', p_shelter), ('Every 2 weeks', null, 2, 'week', p_shelter),
    ('Monthly', null, 1, 'month', p_shelter)
  on conflict (shelter_id, label) do nothing;

  -- 0417: one row of defaults, so the Stocktaking switches and the Website editor have something to update.
  insert into public.site_content (shelter_id) values (p_shelter) on conflict (shelter_id) do nothing;
  perform set_config('request.headers', coalesce(v_hdr, ''), true);
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. bills: the header
-- ---------------------------------------------------------------------------
create table if not exists public.bills (
  id uuid primary key default gen_random_uuid(),
  shelter_id uuid not null default public.current_shelter_id() references public.shelters (id),
  supplier_id uuid,
  supplier_location_id uuid references public.supplier_locations (id),
  no_name_on_receipt boolean not null default false,
  bill_date date default current_date,
  date_precision text not null default 'day',
  bill_period date,
  amount numeric(12, 2) not null check (amount >= 0),
  vat_amount numeric(12, 2),
  note text,
  added_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  correction_reason text,
  voided_at timestamptz,
  voided_by uuid references auth.users (id) on delete set null,
  void_reason text,
  duplicate_of uuid references public.bills (id),
  constraint bills_id_shelter_once unique (id, shelter_id),
  constraint bills_supplier_fkey foreign key (supplier_id, shelter_id) references public.suppliers (id, shelter_id),
  constraint bills_vat_sane check (vat_amount is null or (vat_amount >= 0 and vat_amount <= amount)),
  constraint bills_void_has_reason check ((voided_at is null and void_reason is null and voided_by is null)
    or (voided_at is not null and void_reason is not null and btrim(void_reason) <> '')),
  constraint bills_not_own_duplicate check (duplicate_of is null or duplicate_of <> id),
  constraint bills_date_precision_chk check (date_precision in ('day', 'month', 'year', 'none')
    and case date_precision
      when 'day' then bill_date is not null and bill_period is null
      when 'month' then bill_date is null and bill_period = date_trunc('month', bill_period)::date
      when 'year' then bill_date is null and bill_period = date_trunc('year', bill_period)::date
      else bill_date is null and bill_period is null end)
);
create index if not exists bills_shelter_date_idx on public.bills (shelter_id, bill_date);
create index if not exists bills_supplier_idx on public.bills (supplier_id);

comment on table public.bills is 'One final bill of any type. What it was for is in bill_lines. Unreviewed and rejected entries stay in bills_inbox.';
comment on column public.bills.id is 'The bill''s own id.';
comment on column public.bills.shelter_id is 'The shelter the bill belongs to.';
comment on column public.bills.supplier_id is 'Who the bill is from. Empty when the receipt names nobody or nobody has named it yet.';
comment on column public.bills.supplier_location_id is 'The branch of the supplier, when known.';
comment on column public.bills.no_name_on_receipt is 'Someone looked and the receipt carries no supplier name.';
comment on column public.bills.bill_date is 'The day on the bill. Null unless date_precision is day: never an invented day.';
comment on column public.bills.date_precision is 'How precisely the date is known: day, month, year or none.';
comment on column public.bills.bill_period is 'First day of the month or year when the day is unknown.';
comment on column public.bills.amount is 'The total as printed, VAT included, in baht.';
comment on column public.bills.vat_amount is 'The VAT printed on the bill, when it states one.';
comment on column public.bills.note is 'Free words about the whole bill.';
comment on column public.bills.added_by is 'Who entered it.';
comment on column public.bills.created_at is 'When it was entered.';
comment on column public.bills.correction_reason is 'Why the bill was last corrected, in the person''s words.';
comment on column public.bills.voided_at is 'When it was voided. A voided bill is kept, never deleted.';
comment on column public.bills.voided_by is 'Who voided it.';
comment on column public.bills.void_reason is 'Why it was voided.';
comment on column public.bills.duplicate_of is 'The bill this one duplicates, when voided for that reason.';

-- ---------------------------------------------------------------------------
-- 4. bill_lines. A line's amount INCLUDES VAT. Null is not priced, 0 is free.
-- ---------------------------------------------------------------------------
create table if not exists public.bill_lines (
  id uuid primary key default gen_random_uuid(),
  shelter_id uuid not null default public.current_shelter_id() references public.shelters (id),
  bill_id uuid not null,
  position integer not null default 0,
  kind_id uuid not null,
  description text,
  amount numeric(12, 2) check (amount >= 0),
  vat_applicable boolean not null default false,
  vat_amount numeric(12, 2),
  is_unallocated boolean not null default false,
  premises_id uuid references public.premises (id),
  account_id uuid references public.bill_accounts (id),
  covers_month date check (covers_month = date_trunc('month', covers_month)::date),
  stock_receipt_id uuid references public.stock_receipts (id),
  maintenance_id uuid references public.maintenance (id),
  resident_id uuid references public.residents (id),
  clinic_visit_id uuid references public.clinic_visits (id),
  constraint bill_lines_bill_fkey foreign key (bill_id, shelter_id) references public.bills (id, shelter_id) on delete cascade,
  constraint bill_lines_kind_fkey foreign key (kind_id, shelter_id) references public.bill_kinds (id, shelter_id),
  constraint bill_lines_vat_sane check (vat_amount is null or (vat_amount >= 0 and vat_amount <= coalesce(amount, 0))),
  constraint bill_lines_one_subject check (num_nonnulls(stock_receipt_id, maintenance_id, resident_id, account_id) <= 1),
  constraint bill_lines_visit_needs_resident check (clinic_visit_id is null or resident_id is not null)
);
create index if not exists bill_lines_bill_idx on public.bill_lines (bill_id);
create index if not exists bill_lines_receipt_idx on public.bill_lines (stock_receipt_id) where stock_receipt_id is not null;
create index if not exists bill_lines_maintenance_idx on public.bill_lines (maintenance_id) where maintenance_id is not null;
create index if not exists bill_lines_resident_idx on public.bill_lines (resident_id) where resident_id is not null;
create index if not exists bill_lines_visit_idx on public.bill_lines (clinic_visit_id) where clinic_visit_id is not null;

comment on table public.bill_lines is 'What a bill was for. The lines of a bill add up to its amount exactly.';
comment on column public.bill_lines.id is 'The line''s own id.';
comment on column public.bill_lines.shelter_id is 'The shelter the line belongs to, always the bill''s.';
comment on column public.bill_lines.bill_id is 'The bill this is a line of.';
comment on column public.bill_lines.position is 'The order the lines are shown in.';
comment on column public.bill_lines.kind_id is 'The type of the line, which decides what it asks for.';
comment on column public.bill_lines.description is 'Free words.';
comment on column public.bill_lines.amount is 'Price in baht INCLUDING VAT. Null is not priced, 0 is free.';
comment on column public.bill_lines.vat_applicable is 'Whether the price carries VAT. Preset from the kind, changeable by the person.';
comment on column public.bill_lines.vat_amount is 'The VAT part of the price, when typed.';
comment on column public.bill_lines.is_unallocated is 'The remainder line the save function adds when the lines total less than the bill.';
comment on column public.bill_lines.premises_id is 'The property. Required on a utility line.';
comment on column public.bill_lines.account_id is 'The meter or account paid.';
comment on column public.bill_lines.covers_month is 'The month a utility line covers.';
comment on column public.bill_lines.stock_receipt_id is 'The goods received that this line paid for.';
comment on column public.bill_lines.maintenance_id is 'The maintenance job, optional.';
comment on column public.bill_lines.resident_id is 'The animal treated. Required on a vet treatment line.';
comment on column public.bill_lines.clinic_visit_id is 'The visit, optional, and of the same animal.';

-- ---------------------------------------------------------------------------
-- 5. Line rules, void rules, the total rule
-- ---------------------------------------------------------------------------
drop trigger if exists bill_lines_a_account_premises on public.bill_lines;
create trigger bill_lines_a_account_premises before insert or update on public.bill_lines
  for each row execute function public.bill_account_premises_in_step();

create or replace function public.bill_lines_rules()
  returns trigger
  language plpgsql
  set search_path = public
as $$
declare
  v_key text;
  v_parent text;
begin
  -- Plain foreign keys ignore row security, so say that each thing named is this shelter's.
  if (new.premises_id is not null and not exists (select 1 from premises x where x.id = new.premises_id and x.shelter_id = new.shelter_id))
     or (new.account_id is not null and not exists (select 1 from bill_accounts x where x.id = new.account_id and x.shelter_id = new.shelter_id))
     or (new.stock_receipt_id is not null and not exists (select 1 from stock_receipts x where x.id = new.stock_receipt_id and x.shelter_id = new.shelter_id))
     or (new.maintenance_id is not null and not exists (select 1 from maintenance x where x.id = new.maintenance_id and x.shelter_id = new.shelter_id))
     or (new.resident_id is not null and not exists (select 1 from residents x where x.id = new.resident_id and x.shelter_id = new.shelter_id))
     or (new.clinic_visit_id is not null and not exists (select 1 from clinic_visits x where x.id = new.clinic_visit_id and x.shelter_id = new.shelter_id)) then
    raise exception 'bill.line_subject_unknown';
  end if;
  if new.clinic_visit_id is not null and not exists (select 1 from clinic_visits v where v.id = new.clinic_visit_id and v.resident_id = new.resident_id) then
    raise exception 'bill.visit_other_resident';
  end if;
  -- One standing line per receipt. A voided bill's line does not hold it, so a wrong bill can be voided and entered again.
  if new.stock_receipt_id is not null then
    perform pg_advisory_xact_lock(hashtextextended(new.stock_receipt_id::text, 0));
    if exists (select 1 from bill_lines l join bills b on b.id = l.bill_id
                where l.stock_receipt_id = new.stock_receipt_id and l.id <> new.id and b.voided_at is null) then
      raise exception 'bill.receipt_already_billed';
    end if;
  end if;
  if not new.is_unallocated then
    select k.key, p.key into v_key, v_parent from bill_kinds k left join bill_kinds p on p.id = k.parent_id where k.id = new.kind_id;
    if (v_key = 'utilities' or v_parent = 'utilities') and new.premises_id is null then
      raise exception 'bill.utility_needs_property';
    end if;
    if v_key = 'vet_appointment' and new.resident_id is null then
      raise exception 'bill.treatment_needs_animal';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists bill_lines_b_rules on public.bill_lines;
create trigger bill_lines_b_rules before insert or update on public.bill_lines
  for each row execute function public.bill_lines_rules();

create or replace function public.bills_stamp_void()
  returns trigger
  language plpgsql
  set search_path = public
as $$
begin
  if old.voided_at is null and new.voided_at is not null and auth.uid() is not null then
    new.voided_by := auth.uid();
  end if;
  return new;
end;
$$;
drop trigger if exists bills_a_stamp_void on public.bills;
create trigger bills_a_stamp_void before update on public.bills for each row execute function public.bills_stamp_void();
drop trigger if exists bills_void_once on public.bills;
create trigger bills_void_once before update on public.bills for each row execute function public.bills_void_once();

-- At commit: at least one line, and the lines (not priced counts as 0) add up to the bill.
create or replace function public.bills_total_in_step()
  returns trigger
  language plpgsql
  set search_path = public
as $$
declare
  v_bill uuid;
  v_amount numeric;
  v_sum numeric;
  v_lines integer;
begin
  if tg_table_name = 'bills' then
    v_bill := new.id;
  elsif tg_op = 'DELETE' then
    v_bill := old.bill_id;
  else
    v_bill := new.bill_id;
  end if;
  select amount into v_amount from bills where id = v_bill;
  if not found then
    return null;
  end if;
  select coalesce(sum(amount), 0), count(*) into v_sum, v_lines from bill_lines where bill_id = v_bill;
  if v_lines = 0 or v_sum <> v_amount then
    raise exception 'bill.lines_not_total';
  end if;
  return null;
end;
$$;
drop trigger if exists bills_total_in_step on public.bills;
create constraint trigger bills_total_in_step after insert or update of amount on public.bills
  deferrable initially deferred for each row execute function public.bills_total_in_step();
drop trigger if exists bill_lines_total_in_step on public.bill_lines;
create constraint trigger bill_lines_total_in_step after insert or update or delete on public.bill_lines
  deferrable initially deferred for each row execute function public.bills_total_in_step();

drop trigger if exists audit_bills on public.bills;
create trigger audit_bills after insert or update or delete on public.bills for each row execute function record_audit();
drop trigger if exists audit_bill_lines on public.bill_lines;
create trigger audit_bill_lines after insert or update or delete on public.bill_lines for each row execute function record_audit();

-- ---------------------------------------------------------------------------
-- 6. Row rules. save_bill() is the only writer of new rows and of lines, so a login has no insert or delete. It may void.
-- ---------------------------------------------------------------------------
alter table public.bills enable row level security;
alter table public.bill_lines enable row level security;

drop policy if exists bills_select_perm on public.bills;
create policy bills_select_perm on public.bills for select to authenticated using ((select has_permission('bills.all')));
drop policy if exists bills_update_perm on public.bills;
create policy bills_update_perm on public.bills for update to authenticated
  using ((select has_permission('bills.all')) and (select has_permission('bills.correct')))
  with check ((select has_permission('bills.all')) and (select has_permission('bills.correct')));
drop policy if exists bill_lines_select_perm on public.bill_lines;
create policy bill_lines_select_perm on public.bill_lines for select to authenticated using ((select has_permission('bills.all')));

revoke all on public.bills from anon, authenticated, service_role;
revoke all on public.bill_lines from anon, authenticated, service_role;
grant select on public.bills to authenticated;
grant select on public.bill_lines to authenticated;
grant update (correction_reason, voided_at, voided_by, void_reason, duplicate_of) on public.bills to authenticated;
grant all on public.bills to service_role;
grant all on public.bill_lines to service_role;

drop policy if exists shelter_scope_select on public.bills;
create policy shelter_scope_select on public.bills as restrictive for select to anon, authenticated
  using (public.is_trusted_caller() or shelter_id = public.current_shelter_id());
drop policy if exists shelter_scope_update on public.bills;
create policy shelter_scope_update on public.bills as restrictive for update to anon, authenticated
  using (public.is_trusted_caller() or shelter_id = public.current_shelter_id());
drop policy if exists shelter_scope_delete on public.bills;
create policy shelter_scope_delete on public.bills as restrictive for delete to anon, authenticated
  using (public.is_trusted_caller() or shelter_id = public.current_shelter_id());
drop policy if exists shelter_scope_select on public.bill_lines;
create policy shelter_scope_select on public.bill_lines as restrictive for select to anon, authenticated
  using (public.is_trusted_caller() or shelter_id = public.current_shelter_id());
drop policy if exists shelter_scope_update on public.bill_lines;
create policy shelter_scope_update on public.bill_lines as restrictive for update to anon, authenticated
  using (public.is_trusted_caller() or shelter_id = public.current_shelter_id());
drop policy if exists shelter_scope_delete on public.bill_lines;
create policy shelter_scope_delete on public.bill_lines as restrictive for delete to anon, authenticated
  using (public.is_trusted_caller() or shelter_id = public.current_shelter_id());

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    drop policy if exists definer_all on public.bills;
    create policy definer_all on public.bills for all to rls_definer using (true) with check (true);
    drop policy if exists definer_all on public.bill_lines;
    create policy definer_all on public.bill_lines for all to rls_definer using (true) with check (true);
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 7. save_bill(): header and lines in one transaction
-- ---------------------------------------------------------------------------
-- p_bill: id (to correct), supplier_id, supplier_location_id, no_name_on_receipt, bill_date, date_precision, bill_period,
--         amount, vat_amount, note, correction_reason.
-- p_lines: array of kind_id, description, amount, vat_applicable (omitted takes the kind's preset), vat_amount, premises_id,
--          account_id, covers_month, stock_receipt_id, maintenance_id, resident_id, clinic_visit_id. All lines are replaced.
--          A line sent back with is_unallocated true is dropped and worked out again.
create or replace function public.save_bill(p_bill jsonb, p_lines jsonb)
  returns uuid
  language plpgsql
  security definer
  set search_path = public
as $$
declare
  v_id uuid := nullif(p_bill ->> 'id', '')::uuid;
  v_shelter uuid;
  v_voided timestamptz;
  v_supplier uuid := nullif(p_bill ->> 'supplier_id', '')::uuid;
  v_location uuid := nullif(p_bill ->> 'supplier_location_id', '')::uuid;
  v_precision text := coalesce(nullif(p_bill ->> 'date_precision', ''), 'day');
  v_amount numeric := (nullif(p_bill ->> 'amount', ''))::numeric(12, 2);
  v_reason text := nullif(btrim(coalesce(p_bill ->> 'correction_reason', '')), '');
  v_vet_supplier boolean;
  v_total numeric;
  v_kind uuid;
  v_kinds integer;
  v_count integer;
  v_next integer;
begin
  if not coalesce((select has_permission('bills.all')), false) then
    raise exception 'bill.save_not_allowed' using errcode = '42501';
  end if;
  if v_amount is null then
    raise exception 'bill.amount_needed';
  end if;
  if jsonb_typeof(coalesce(p_lines, '[]'::jsonb)) <> 'array' then
    raise exception 'bill.lines_unreadable';
  end if;

  if v_id is null then
    v_shelter := current_shelter_id();
  else
    if not coalesce((select has_permission('bills.correct')), false) then
      raise exception 'bill.correct_not_allowed' using errcode = '42501';
    end if;
    select shelter_id, voided_at into v_shelter, v_voided from bills
     where id = v_id and (is_trusted_caller() or shelter_id = current_shelter_id()) for update;
    if not found then
      raise exception 'bill.not_found';
    end if;
    if v_voided is not null then
      raise exception 'bill.voided';
    end if;
    if v_reason is null then
      raise exception 'bill.reason_needed';
    end if;
  end if;

  if v_supplier is not null and not exists (select 1 from suppliers s where s.id = v_supplier and s.shelter_id = v_shelter) then
    raise exception 'bill.supplier_unknown';
  end if;
  if v_location is not null and not exists (select 1 from supplier_locations l where l.id = v_location and l.supplier_id = v_supplier) then
    raise exception 'bill.supplier_unknown';
  end if;

  if v_id is null then
    insert into bills (shelter_id, supplier_id, supplier_location_id, no_name_on_receipt, bill_date, date_precision, bill_period, amount, vat_amount, note)
    values (v_shelter, v_supplier, v_location, coalesce((p_bill ->> 'no_name_on_receipt')::boolean, false),
            case when v_precision = 'day' then coalesce(nullif(p_bill ->> 'bill_date', '')::date, current_date) end, v_precision,
            nullif(p_bill ->> 'bill_period', '')::date, v_amount, nullif(p_bill ->> 'vat_amount', '')::numeric,
            nullif(btrim(coalesce(p_bill ->> 'note', '')), ''))
    returning id into v_id;
  else
    update bills set
      supplier_id = v_supplier, supplier_location_id = v_location,
      no_name_on_receipt = coalesce((p_bill ->> 'no_name_on_receipt')::boolean, false),
      bill_date = case when v_precision = 'day' then coalesce(nullif(p_bill ->> 'bill_date', '')::date, current_date) end,
      date_precision = v_precision, bill_period = nullif(p_bill ->> 'bill_period', '')::date,
      amount = v_amount, vat_amount = nullif(p_bill ->> 'vat_amount', '')::numeric,
      note = nullif(btrim(coalesce(p_bill ->> 'note', '')), ''), correction_reason = v_reason
    where id = v_id;
    delete from bill_lines where bill_id = v_id;
  end if;

  v_vet_supplier := exists (select 1 from supplier_kinds sk join bill_kinds k on k.id = sk.kind_id
                             where sk.supplier_id = v_supplier and k.key = 'vet_appointment');

  insert into bill_lines (shelter_id, bill_id, position, kind_id, description, amount, vat_applicable, vat_amount, premises_id,
                          account_id, covers_month, stock_receipt_id, maintenance_id, resident_id, clinic_visit_id)
  select v_shelter, v_id, e.ord::int, nullif(e.line ->> 'kind_id', '')::uuid, nullif(btrim(coalesce(e.line ->> 'description', '')), ''),
         nullif(e.line ->> 'amount', '')::numeric,
         coalesce((e.line ->> 'vat_applicable')::boolean,
                  (select k.vat_rule = 'vat' or (k.vat_rule = 'medication' and v_vet_supplier) from bill_kinds k
                    where k.id = nullif(e.line ->> 'kind_id', '')::uuid), false),
         nullif(e.line ->> 'vat_amount', '')::numeric, nullif(e.line ->> 'premises_id', '')::uuid,
         nullif(e.line ->> 'account_id', '')::uuid, nullif(e.line ->> 'covers_month', '')::date,
         nullif(e.line ->> 'stock_receipt_id', '')::uuid, nullif(e.line ->> 'maintenance_id', '')::uuid,
         nullif(e.line ->> 'resident_id', '')::uuid, nullif(e.line ->> 'clinic_visit_id', '')::uuid
    from jsonb_array_elements(coalesce(p_lines, '[]'::jsonb)) with ordinality e (line, ord)
   where not coalesce((e.line ->> 'is_unallocated')::boolean, false);

  select coalesce(sum(amount), 0), count(*), coalesce(max(position), 0) + 1 into v_total, v_count, v_next from bill_lines where bill_id = v_id;
  if v_total > v_amount then
    raise exception 'bill.lines_over_total';
  end if;
  if v_total < v_amount or v_count = 0 then
    select count(*), (array_agg(sk.kind_id))[1] into v_kinds, v_kind from supplier_kinds sk where sk.supplier_id = v_supplier;
    if v_kinds <> 1 then
      select id into v_kind from bill_kinds where shelter_id = v_shelter and key = 'unallocated';
    end if;
    insert into bill_lines (shelter_id, bill_id, position, kind_id, description, amount, vat_applicable, is_unallocated)
    values (v_shelter, v_id, v_next, v_kind, 'Unallocated', v_amount - v_total,
            coalesce((select k.vat_rule = 'vat' or (k.vat_rule = 'medication' and v_vet_supplier) from bill_kinds k where k.id = v_kind), false), true);
  end if;
  return v_id;
end;
$$;

revoke all on function public.save_bill(jsonb, jsonb) from public, anon;
grant execute on function public.save_bill(jsonb, jsonb) to authenticated, service_role;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.save_bill(jsonb, jsonb) owner to rls_definer;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 8. The waiting card: recorded, then reviewed. A rejected card is kept. prefill holds what image recognition may later read.
-- ---------------------------------------------------------------------------
alter table public.bills_inbox add column if not exists supplier_id uuid references public.suppliers (id) on delete set null;
alter table public.bills_inbox add column if not exists delivery_id uuid references public.stock_deliveries (id) on delete set null;
alter table public.bills_inbox add column if not exists bill_id uuid references public.bills (id) on delete set null;
alter table public.bills_inbox add column if not exists rejected_at timestamptz;
alter table public.bills_inbox add column if not exists rejected_by uuid references auth.users (id) on delete set null;
alter table public.bills_inbox add column if not exists reject_reason text;
alter table public.bills_inbox add column if not exists prefill jsonb;
alter table public.bills_inbox drop constraint if exists bills_inbox_prefill_object;
alter table public.bills_inbox add constraint bills_inbox_prefill_object check (prefill is null or jsonb_typeof(prefill) = 'object');
alter table public.bills_inbox drop constraint if exists bills_inbox_one_outcome;
alter table public.bills_inbox add constraint bills_inbox_one_outcome check (bill_id is null or rejected_at is null);
comment on column public.bills_inbox.supplier_id is 'Who the recorded bill is from, when known.';
comment on column public.bills_inbox.delivery_id is 'The goods received that this invoice is for.';
comment on column public.bills_inbox.bill_id is 'The final bill this card became. Set on review.';
comment on column public.bills_inbox.rejected_at is 'When the reviewer rejected it. The card is kept.';
comment on column public.bills_inbox.rejected_by is 'Who rejected it.';
comment on column public.bills_inbox.reject_reason is 'Why it was rejected.';
comment on column public.bills_inbox.prefill is 'Fields and lines read from the photo, for a person to confirm. Nothing here counts anywhere. Shaped as the two arguments of save_bill, under bill and lines.';

-- ---------------------------------------------------------------------------
-- 9. A bill's photos
-- ---------------------------------------------------------------------------
create or replace function public.bill_owner_can(p_owner_type attachment_owner_type, p_write boolean)
  returns boolean
  language sql
  stable
as $$
  select case p_owner_type::text
    when 'clinic_visit' then coalesce((select has_permission('medical.visits', case when p_write then 'edit' else 'read' end)), false)
    when 'stock_receipt' then coalesce((select has_permission('stock.delivery')), false)
      or (not p_write and coalesce((select has_permission('reports.expenses', 'read')), false))
    when 'stock_delivery' then coalesce((select has_permission('stock.delivery')), false)
      or (not p_write and coalesce((select has_permission('reports.expenses', 'read')), false))
    when 'bill_inbox' then coalesce((select can_use_bills_inbox()), false)
    when 'maintenance_bill' then coalesce((select has_permission('maintenance.bills')), false)
      or (not p_write and coalesce((select has_permission('reports.expenses', 'read')), false))
    when 'utility_bill' then coalesce((select has_permission('bills.utilities')), false)
      or (not p_write and coalesce((select has_permission('reports.expenses', 'read')), false))
    when 'general_bill' then coalesce((select has_permission('bills.general')), false)
      or (not p_write and coalesce((select has_permission('reports.expenses', 'read')), false))
    when 'bill' then coalesce((select has_permission('bills.all')), false)
      or (not p_write and coalesce((select has_permission('reports.expenses', 'read')), false))
    else false
  end;
$$;

-- record_attachment(): 0365's body with the one case added for a bill.
create or replace function public.record_attachment(
  p_owner_type attachment_owner_type,
  p_owner_id uuid,
  p_drive_file_id text,
  p_file_name text default null,
  p_sub_folder text default null,
  p_date_taken date default null,
  p_adoption_update_id uuid default null,
  p_purpose text default 'bill',
  p_media_kind text default 'photo'
)
returns table(attachment attachments, is_profile boolean)
language plpgsql security definer
set search_path to 'public'
as $$
declare
  v_attachment attachments;
  v_is_profile boolean := false;
  v_allowed boolean;
  v_medical boolean := lower(btrim(coalesce(p_sub_folder, ''), E' \t\r\n\f\v')) = 'medical';
  v_is_picture boolean;
  v_illustrates boolean := false;
begin
  if p_purpose is null or p_purpose not in ('bill', 'report') or (p_purpose = 'report' and p_owner_type <> 'clinic_visit') then
    raise exception 'attachment.purpose_invalid';
  end if;

  if p_media_kind is null or p_media_kind not in ('photo', 'video') then
    raise exception 'attachment.media_kind_invalid';
  end if;
  v_is_picture := p_media_kind = 'photo' and coalesce(p_file_name, '') !~* '[.](mp4|mov|m4v|webm|mkv|avi|3gp|mpg|mpeg|wmv)[[:space:]]*$';

  if p_owner_type::text = 'resident' and p_adoption_update_id is not null then
    v_illustrates := coalesce((select has_permission('resident.adoption_news')), false)
      and exists (
        select 1 from adoption_updates u
         where u.id = p_adoption_update_id
           and u.resident_id = p_owner_id
           and lower(btrim(coalesce(p_sub_folder, ''))) = to_char(u.received_on, 'YYYYMMDD')
      );
  end if;

  v_allowed := case p_owner_type::text
    when 'resident' then v_illustrates
                      or coalesce((select has_permission('photos.resident_add')), false)
                      or coalesce((select has_permission('photos.shelter_add')), false)
    when 'blood_test' then coalesce((select has_permission('medical.blood_tests')), false)
    when 'procedure' then coalesce((select has_permission('medical.procedures')), false)
    when 'maintenance' then coalesce((select has_permission('maintenance.photos')), false)
    when 'project' then coalesce((select has_permission('projects.photos')), false)
    when 'event' then coalesce((select has_permission('events.run')), false)
    when 'clinic_visit' then coalesce((select bill_owner_can(p_owner_type, true)), false)
    when 'stock_receipt' then coalesce((select bill_owner_can(p_owner_type, true)), false)
    when 'stock_delivery' then coalesce((select bill_owner_can(p_owner_type, true)), false)
    when 'bill_inbox' then coalesce((select bill_owner_can(p_owner_type, true)), false)
    when 'maintenance_bill' then coalesce((select bill_owner_can(p_owner_type, true)), false)
    when 'utility_bill' then coalesce((select bill_owner_can(p_owner_type, true)), false)
    when 'general_bill' then coalesce((select bill_owner_can(p_owner_type, true)), false)
    when 'bill' then coalesce((select bill_owner_can(p_owner_type, true)), false)
    else false
  end;

  if not v_allowed then
    raise exception 'attachment.add_not_allowed';
  end if;

  if p_owner_type::text = 'event' and not exists (select 1 from fundraising_events e where e.id = p_owner_id) then
    raise exception 'attachment.event_not_found';
  end if;

  if p_owner_type::text = 'resident' and v_medical
     and not coalesce((select has_permission('photos.medical_add')), false) then
    raise exception 'attachment.medical_folder_not_allowed';
  end if;

  if p_owner_type::text = 'resident'
     and not v_medical
     and not v_illustrates
     and not (select can_publish_resident_photos())
     and not (
       p_adoption_update_id is null
       and lower(btrim(coalesce(p_sub_folder, ''))) = 'shelter'
       and coalesce((select has_permission('photos.shelter_add')), false)
     ) then
    raise exception 'attachment.shelter_folder_only';
  end if;

  if p_adoption_update_id is not null and not exists (
    select 1 from adoption_updates u
     where u.id = p_adoption_update_id
       and p_owner_type::text = 'resident'
       and u.resident_id = p_owner_id
  ) then
    raise exception 'attachment.update_not_this_residents';
  end if;

  insert into attachments (owner_type, owner_id, sub_folder, drive_file_id, file_name, date_taken, uploaded_by, adoption_update_id, purpose, media_kind)
  values (p_owner_type, p_owner_id, p_sub_folder, p_drive_file_id, p_file_name, p_date_taken, auth.uid(), p_adoption_update_id, p_purpose, p_media_kind)
  returning * into v_attachment;

  if p_owner_type::text = 'resident' and v_attachment.approved_at is not null and not v_medical and v_is_picture then
    update residents
    set profile_photo_drive_file_id = p_drive_file_id
    where id = p_owner_id
      and profile_photo_drive_file_id is null;

    if found then
      v_is_profile := true;
    end if;
  end if;

  return query select v_attachment, v_is_profile;
end;
$$;

-- ---------------------------------------------------------------------------
-- 10. The expense report and its two siblings: 0520's, plus the new lines. row_id of a bill row is the LINE's id.
-- ---------------------------------------------------------------------------
create or replace function public.expense_report(p_from date, p_to date)
  returns table (
    source text, row_id uuid, bill_date date, kind_id uuid, kind_label text, parent_label text, amount numeric,
    covers_month date, note text, receipt_file_id text, receipt_count integer
  )
  language plpgsql stable security definer set search_path = public
as $$
begin
  if not coalesce((select has_permission('reports.expenses', 'read')), false) then
    raise exception 'reports.expenses is needed to read the expense report' using errcode = '42501';
  end if;

  return query
  with rows as (
    select 'utility_bill'::text as src, u.id as rid, u.bill_date as d, u.kind_id as k, u.amount as amt, u.covers_month as cm, u.note as nt
      from utility_bills u where u.voided_at is null
    union all
    select 'general_bill', g.id, g.bill_date, g.kind_id, g.amount, null::date, g.note
      from general_bills g where g.voided_at is null
    union all
    select 'bill', l.id, b.bill_date, l.kind_id, l.amount, l.covers_month, coalesce(l.description, b.note)
      from bill_lines l join bills b on b.id = l.bill_id
     where b.voided_at is null
    union all
    select 'maintenance_bill', m.id, m.bill_date, (select bk.id from bill_kinds bk where bk.key = 'maintenance'), m.amount, null::date, m.note
      from maintenance_bills m
    union all
    select 'stock_delivery', s.id, coalesce(s.bill_date, (s.received_at at time zone 'Asia/Bangkok')::date), s.kind_id, s.amount, null::date, s.note
      from stock_deliveries s
    union all
    select 'stock_receipt', r.id, (r.received_at at time zone 'Asia/Bangkok')::date,
           (select bk.id from bill_kinds bk where bk.key = case r.item_kind when 'medication' then 'medicine' else 'food' end),
           r.cost, null::date, r.note
      from stock_receipts r
     where r.delivery_id is null and r.cost is not null
    union all
    select 'clinic_visit', v.id, (v.appointment_date at time zone 'Asia/Bangkok')::date, null::uuid, v.cost, null::date, null::text
      from clinic_visits v
     where v.archived_at is null and v.status <> 'cancelled' and v.cost is not null
  )
  select x.src, x.rid, x.d, x.k, bk.label, pk.label, x.amt, x.cm, x.nt,
         case when x.src = 'clinic_visit' then null::text
              else (select a.drive_file_id from attachments a where a.owner_type::text = x.src and a.owner_id = coalesce((select bl.bill_id from bill_lines bl where x.src = 'bill' and bl.id = x.rid), x.rid) order by a.uploaded_at limit 1) end,
         case when x.src = 'clinic_visit' then 0
              else (select count(*)::int from attachments a where a.owner_type::text = x.src and a.owner_id = coalesce((select bl.bill_id from bill_lines bl where x.src = 'bill' and bl.id = x.rid), x.rid)) end
    from rows x
    left join bill_kinds bk on bk.id = x.k
    left join bill_kinds pk on pk.id = bk.parent_id
   where x.amt is not null
     and (x.k is not null or x.src = 'clinic_visit')
     and x.d >= p_from and x.d <= p_to
   order by x.d desc, x.rid;
end;
$$;

create or replace function public.expense_less_precise(p_from date, p_to date)
  returns table (date_precision text, bills integer, total numeric)
  language plpgsql stable security definer set search_path = public
as $$
begin
  if not coalesce((select has_permission('reports.expenses', 'read')), false) then
    raise exception 'reports.expenses is needed to read the expense report' using errcode = '42501';
  end if;
  return query
  select r.p, count(distinct r.id)::int, coalesce(sum(r.amt), 0)
    from (
      select u.id as id, u.date_precision as p, u.bill_period as bp, u.amount as amt, u.kind_id as k from utility_bills u where u.bill_date is null and u.voided_at is null
      union all
      select g.id, g.date_precision, g.bill_period, g.amount, g.kind_id from general_bills g where g.bill_date is null and g.voided_at is null
      union all
      select b.id, b.date_precision, b.bill_period, l.amount, l.kind_id from bill_lines l join bills b on b.id = l.bill_id where b.bill_date is null and b.voided_at is null
    ) r
   where r.amt is not null and r.k is not null
     and (r.p = 'none' or (r.bp >= p_from and r.bp <= p_to))
   group by r.p order by r.p;
end;
$$;

create or replace function public.expense_month_only(p_from date, p_to date)
  returns table (bill_month date, kind_id uuid, kind_label text, parent_label text, bills integer, total numeric)
  language plpgsql stable security definer set search_path = public
as $$
begin
  if not coalesce((select has_permission('reports.expenses', 'read')), false) then
    raise exception 'reports.expenses is needed to read the expense report' using errcode = '42501';
  end if;
  return query
  select r.bp, r.k, bk.label, pk.label, count(distinct r.id)::int, coalesce(sum(r.amt), 0)
    from (
      select u.id as id, u.bill_period as bp, u.amount as amt, u.kind_id as k from utility_bills u where u.bill_date is null and u.date_precision = 'month' and u.voided_at is null
      union all
      select g.id, g.bill_period, g.amount, g.kind_id from general_bills g where g.bill_date is null and g.date_precision = 'month' and g.voided_at is null
      union all
      select b.id, b.bill_period, l.amount, l.kind_id from bill_lines l join bills b on b.id = l.bill_id where b.bill_date is null and b.date_precision = 'month' and b.voided_at is null
    ) r
    left join bill_kinds bk on bk.id = r.k
    left join bill_kinds pk on pk.id = bk.parent_id
   where r.amt is not null and r.k is not null and r.bp >= p_from and r.bp <= p_to
   group by r.bp, r.k, bk.label, pk.label
   order by r.bp desc, bk.label;
end;
$$;

notify pgrst, 'reload schema';
