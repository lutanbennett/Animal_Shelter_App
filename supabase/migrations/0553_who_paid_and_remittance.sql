-- consumer: none
-- #stexp t2. Who paid a bill, and the remittance that settles a set of them.
-- Shape: docs/decisions/2026-12-16-staff-paid-bills-shape.md. App half: docs/decisions/2026-12-16-staff-paid-schema.md.
--   A bill names the person who paid it out of their own pocket: a contact OR a sign-in, never both. Neither: the shelter paid.
--   A remittance says that person has been paid back for named whole bills. IT IS NOT AN EXPENSE: it is its own two tables,
--   which expense_report and its siblings do not read, so no total can see it.
--   A bill on a live remittance refuses a change of total or payer, and refuses voiding, until the remittance is undone.
--   A remittance holds its transfer slip: attachment owner type bill_remittance, purpose payment_slip (0542), and nothing else.
-- Refusals are keys. Re-runnable.

-- The new owner type is only ever compared as TEXT below: a value added in a transaction cannot be used in it as the enum.
alter type public.attachment_owner_type add value if not exists 'bill_remittance';

-- ---------------------------------------------------------------------------
-- 1. The activity and the card (given to no role: Lutan assigns it in Who does what)
-- ---------------------------------------------------------------------------
select set_config('request.headers', json_build_object('x-shelter-id', (select id::text from shelters order by created_at, id limit 1))::text, true);
insert into permission_activities (key, kind, area, sort)
values ('bills.reimburse', 'yesno', 'maintenance', 107)
on conflict (key) do update set kind = excluded.kind, area = excluded.area, sort = excluded.sort;
insert into card_grants (card, activity, level) values ('repay_people', 'bills.reimburse', 2)
on conflict (card, activity) do update set level = excluded.level;
insert into card_features (card, feature_id)
select 'repay_people', cf.feature_id from card_features cf where cf.card = 'bills'
on conflict (card) do update set feature_id = excluded.feature_id;
select set_config('request.headers', '', true);

-- ---------------------------------------------------------------------------
-- 2. Who paid
-- ---------------------------------------------------------------------------
-- No "on delete" clause on purpose: a person who is owed, or was repaid, cannot be deleted into "the shelter paid".
alter table public.bills add column if not exists paid_by_contact_id uuid references public.contacts (id);
alter table public.bills add column if not exists paid_by_user_id uuid references auth.users (id);
alter table public.bills drop constraint if exists bills_one_payer;
alter table public.bills add constraint bills_one_payer check (num_nonnulls(paid_by_contact_id, paid_by_user_id) <= 1);
comment on column public.bills.paid_by_contact_id is 'The contact who paid this with their own money. Null with paid_by_user_id null: the shelter paid.';
comment on column public.bills.paid_by_user_id is 'The staff sign-in who paid this with their own money. Never also a contact.';

-- ---------------------------------------------------------------------------
-- 3. The remittance
-- ---------------------------------------------------------------------------
create table if not exists public.bill_remittances (
  id uuid primary key default gen_random_uuid(),
  shelter_id uuid not null default public.current_shelter_id() references public.shelters (id),
  paid_to_contact_id uuid references public.contacts (id),
  paid_to_user_id uuid references auth.users (id),
  paid_on date not null default current_date,
  amount numeric(12, 2) not null check (amount >= 0),
  note text,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  undone_at timestamptz,
  undone_by uuid references auth.users (id) on delete set null,
  undo_reason text,
  constraint bill_remittances_one_payee check (num_nonnulls(paid_to_contact_id, paid_to_user_id) = 1),
  constraint bill_remittances_undo_has_reason check ((undone_at is null and undo_reason is null and undone_by is null)
    or (undone_at is not null and undo_reason is not null and btrim(undo_reason) <> ''))
);
comment on table public.bill_remittances is
  'Money the shelter sent a person to repay bills they paid (0553). A reconciliation, NOT an expense: no expense figure may read it. Undone, never deleted.';

create table if not exists public.bill_remittance_bills (
  remittance_id uuid not null references public.bill_remittances (id),
  bill_id uuid not null references public.bills (id),
  shelter_id uuid not null default public.current_shelter_id() references public.shelters (id),
  amount numeric(12, 2) not null,
  undone boolean not null default false,
  primary key (remittance_id, bill_id)
);
comment on table public.bill_remittance_bills is 'The whole bills a remittance repaid, each at the total it had then. At most one live row per bill.';
create unique index if not exists bill_remittance_bills_one_live on public.bill_remittance_bills (bill_id) where not undone;
create index if not exists bills_paid_by_user_idx on public.bills (paid_by_user_id) where paid_by_user_id is not null;
create index if not exists bills_paid_by_contact_idx on public.bills (paid_by_contact_id) where paid_by_contact_id is not null;

drop trigger if exists audit_bill_remittances on public.bill_remittances;
create trigger audit_bill_remittances after insert or update or delete on public.bill_remittances for each row execute function record_audit();

-- Read only for a login: remit_bills() and undo_bill_remittance() are the only writers.
-- bills.all reads too, so a bill can say it has been repaid and the refusal below can name the remittance.
alter table public.bill_remittances enable row level security;
alter table public.bill_remittance_bills enable row level security;
drop policy if exists bill_remittances_select_perm on public.bill_remittances;
create policy bill_remittances_select_perm on public.bill_remittances for select to authenticated
  using ((select has_permission('bills.reimburse')) or (select has_permission('bills.all')));
drop policy if exists bill_remittance_bills_select_perm on public.bill_remittance_bills;
create policy bill_remittance_bills_select_perm on public.bill_remittance_bills for select to authenticated
  using ((select has_permission('bills.reimburse')) or (select has_permission('bills.all')));
revoke all on public.bill_remittances from anon, authenticated, service_role;
revoke all on public.bill_remittance_bills from anon, authenticated, service_role;
grant select on public.bill_remittances to authenticated;
grant select on public.bill_remittance_bills to authenticated;
grant all on public.bill_remittances to service_role;
grant all on public.bill_remittance_bills to service_role;

drop policy if exists shelter_scope_select on public.bill_remittances;
create policy shelter_scope_select on public.bill_remittances as restrictive for select to anon, authenticated
  using (public.is_trusted_caller() or shelter_id = public.current_shelter_id());
drop policy if exists shelter_scope_update on public.bill_remittances;
create policy shelter_scope_update on public.bill_remittances as restrictive for update to anon, authenticated
  using (public.is_trusted_caller() or shelter_id = public.current_shelter_id());
drop policy if exists shelter_scope_delete on public.bill_remittances;
create policy shelter_scope_delete on public.bill_remittances as restrictive for delete to anon, authenticated
  using (public.is_trusted_caller() or shelter_id = public.current_shelter_id());
drop policy if exists shelter_scope_select on public.bill_remittance_bills;
create policy shelter_scope_select on public.bill_remittance_bills as restrictive for select to anon, authenticated
  using (public.is_trusted_caller() or shelter_id = public.current_shelter_id());
drop policy if exists shelter_scope_update on public.bill_remittance_bills;
create policy shelter_scope_update on public.bill_remittance_bills as restrictive for update to anon, authenticated
  using (public.is_trusted_caller() or shelter_id = public.current_shelter_id());
drop policy if exists shelter_scope_delete on public.bill_remittance_bills;
create policy shelter_scope_delete on public.bill_remittance_bills as restrictive for delete to anon, authenticated
  using (public.is_trusted_caller() or shelter_id = public.current_shelter_id());

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    drop policy if exists definer_all on public.bill_remittances;
    create policy definer_all on public.bill_remittances for all to rls_definer using (true) with check (true);
    drop policy if exists definer_all on public.bill_remittance_bills;
    create policy definer_all on public.bill_remittance_bills for all to rls_definer using (true) with check (true);
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 4. The rules on bills, held in the database whoever writes
-- ---------------------------------------------------------------------------
create or replace function public.bills_payer_rules()
  returns trigger
  language plpgsql
  set search_path = public
as $$
declare
  v_remit uuid;
  v_on date;
begin
  if tg_op = 'UPDATE' and (new.amount is distinct from old.amount or new.paid_by_contact_id is distinct from old.paid_by_contact_id
      or new.paid_by_user_id is distinct from old.paid_by_user_id or new.voided_at is distinct from old.voided_at) then
    select r.id, r.paid_on into v_remit, v_on from bill_remittance_bills i join bill_remittances r on r.id = i.remittance_id
     where i.bill_id = old.id and not i.undone;
    if found then
      raise exception 'bill.repaid' using detail = format('remittance %s of %s', v_remit, v_on);
    end if;
  end if;
  -- Plain foreign keys ignore row security, so say that a newly named payer is this shelter's.
  if new.paid_by_contact_id is not null and (tg_op = 'INSERT' or new.paid_by_contact_id is distinct from old.paid_by_contact_id)
     and not exists (select 1 from contacts c where c.id = new.paid_by_contact_id and c.shelter_id = new.shelter_id) then
    raise exception 'bill.payer_unknown';
  end if;
  if new.paid_by_user_id is not null and (tg_op = 'INSERT' or new.paid_by_user_id is distinct from old.paid_by_user_id)
     and not exists (select 1 from user_roles u where u.user_id = new.paid_by_user_id and u.shelter_id = new.shelter_id) then
    raise exception 'bill.payer_unknown';
  end if;
  return new;
end;
$$;
drop trigger if exists bills_b_payer_rules on public.bills;
create trigger bills_b_payer_rules before insert or update on public.bills for each row execute function public.bills_payer_rules();

-- save_bill(): 0543's, plus the two payer keys. A new bill asks bills.all and a filed one also bills.correct, as before.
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
  v_header_vat numeric := (nullif(p_bill ->> 'vat_amount', ''))::numeric(12, 2);
  v_rest jsonb;
  v_applies boolean;
  v_typed numeric;
  v_line_vat numeric;
  -- 0553 (#stexp): who paid. A caller that sends neither key leaves it as it is.
  v_paid_said boolean := p_bill ? 'paid_by_contact_id' or p_bill ? 'paid_by_user_id';
  v_paid_contact uuid := nullif(p_bill ->> 'paid_by_contact_id', '')::uuid;
  v_paid_user uuid := nullif(p_bill ->> 'paid_by_user_id', '')::uuid;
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

  -- A typed VAT figure needs a price it fits inside, on a line that is not marked as carrying none.
  if exists (select 1 from jsonb_array_elements(coalesce(p_lines, '[]'::jsonb)) e (line)
              where nullif(e.line ->> 'vat_amount', '')::numeric > 0 and not (e.line ->> 'vat_applicable')::boolean) then
    raise exception 'bill.vat_on_exempt_line';
  end if;
  if exists (select 1 from jsonb_array_elements(coalesce(p_lines, '[]'::jsonb)) e (line)
              where not coalesce((e.line ->> 'is_unallocated')::boolean, false)
                and nullif(e.line ->> 'vat_amount', '')::numeric > coalesce(nullif(e.line ->> 'amount', '')::numeric, 0)) then
    raise exception 'bill.vat_over_price';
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
    insert into bills (paid_by_contact_id, paid_by_user_id, shelter_id, supplier_id, supplier_location_id, no_name_on_receipt, bill_date, date_precision, bill_period, amount, vat_amount, note)
    values (v_paid_contact, v_paid_user, v_shelter, v_supplier, v_location, coalesce((p_bill ->> 'no_name_on_receipt')::boolean, false),
            case when v_precision = 'day' then coalesce(nullif(p_bill ->> 'bill_date', '')::date, current_date) end, v_precision,
            nullif(p_bill ->> 'bill_period', '')::date, v_amount, nullif(p_bill ->> 'vat_amount', '')::numeric,
            nullif(btrim(coalesce(p_bill ->> 'note', '')), ''))
    returning id into v_id;
  else
    update bills set
      paid_by_contact_id = case when v_paid_said then v_paid_contact else paid_by_contact_id end,
      paid_by_user_id = case when v_paid_said then v_paid_user else paid_by_user_id end,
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
                          account_id, covers_month, stock_receipt_id, maintenance_id, resident_id, clinic_visit_id, vat_is_typed, deposit_bill_id)
  select v_shelter, v_id, e.ord::int, nullif(e.line ->> 'kind_id', '')::uuid, nullif(btrim(coalesce(e.line ->> 'description', '')), ''),
         nullif(e.line ->> 'amount', '')::numeric,
         coalesce((e.line ->> 'vat_applicable')::boolean, case when nullif(e.line ->> 'vat_amount', '')::numeric > 0 then true end,
                  (select k.vat_rule = 'vat' or (k.vat_rule = 'medication' and v_vet_supplier) from bill_kinds k
                    where k.id = nullif(e.line ->> 'kind_id', '')::uuid), false),
         nullif(e.line ->> 'vat_amount', '')::numeric, nullif(e.line ->> 'premises_id', '')::uuid,
         nullif(e.line ->> 'account_id', '')::uuid, nullif(e.line ->> 'covers_month', '')::date,
         nullif(e.line ->> 'stock_receipt_id', '')::uuid, nullif(e.line ->> 'maintenance_id', '')::uuid,
         nullif(e.line ->> 'resident_id', '')::uuid, nullif(e.line ->> 'clinic_visit_id', '')::uuid,
         nullif(e.line ->> 'vat_amount', '') is not null, nullif(e.line ->> 'deposit_bill_id', '')::uuid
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
    -- The person may have said what the VAT on the remainder is: a line sent back with is_unallocated carries it.
    select e.line into v_rest from jsonb_array_elements(coalesce(p_lines, '[]'::jsonb)) e (line)
     where coalesce((e.line ->> 'is_unallocated')::boolean, false) limit 1;
    v_typed := nullif(v_rest ->> 'vat_amount', '')::numeric;
    v_applies := coalesce((v_rest ->> 'vat_applicable')::boolean, case when v_typed > 0 then true end,
                          (select k.vat_rule = 'vat' or (k.vat_rule = 'medication' and v_vet_supplier) from bill_kinds k where k.id = v_kind), false);
    if v_typed > v_amount - v_total then
      raise exception 'bill.vat_over_price';
    end if;
    insert into bill_lines (shelter_id, bill_id, position, kind_id, description, amount, vat_applicable, vat_amount, vat_is_typed, is_unallocated)
    values (v_shelter, v_id, v_next, v_kind, 'Unallocated', v_amount - v_total, v_applies, v_typed, v_typed is not null, true);
  end if;

  -- Work out each line's VAT: a price includes it, so it is 7/107 of the price. A typed figure stands.
  update bill_lines set vat_amount = case
      when not vat_applicable then case when vat_is_typed then 0 end
      when vat_is_typed then vat_amount
      else round(amount * 7 / 107, 2) end
   where bill_id = v_id;

  -- The VAT printed on the receipt is the figure trusted. The lines may differ by 1 baht or 0.5% of it, whichever is larger.
  -- With no printed figure there is nothing to reconcile with.
  if v_header_vat is not null then
    select coalesce(sum(vat_amount), 0) into v_line_vat from bill_lines where bill_id = v_id;
    if abs(v_line_vat - v_header_vat) > greatest(1, v_header_vat * 0.005) then
      raise exception 'bill.vat_not_reconciled';
    end if;
  end if;
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. Functions
-- ---------------------------------------------------------------------------
-- The one list of who can have paid: live sign-ins, then contacts whose email is not one of theirs, plus anyone already named
-- on a bill (is_current false) so their name can still be shown. Owned by postgres, not rls_definer: it reads auth.users.
create or replace function public.bill_payees()
  returns table (payee_kind text, payee_id uuid, name text, is_current boolean)
  language plpgsql stable security definer set search_path = public
as $$
declare v_shelter uuid := current_shelter_id();
begin
  if not (coalesce((select has_permission('bills.all')), false) or coalesce((select has_permission('bills.reimburse')), false)) then
    raise exception 'bill.payees_not_allowed' using errcode = '42501';
  end if;
  return query
  with staff as (
    select u.user_id as id,
           bool_or(u.archived_at is null and (u.starts_on is null or u.starts_on <= current_date)
                   and (u.ends_on is null or u.ends_on >= current_date)) as live
      from user_roles u where u.shelter_id = v_shelter group by u.user_id
  ),
  named as (
    select b.paid_by_user_id as uid, b.paid_by_contact_id as cid from bills b where b.shelter_id = v_shelter
  ),
  people as (
    select 'user'::text as k, s.id, coalesce(login_display_name(s.id), a.email::text) as nm, s.live
      from staff s join auth.users a on a.id = s.id
     where s.live or exists (select 1 from named n where n.uid = s.id)
    union all
    select 'contact', c.id, c.name,
           c.archived_at is null and not exists (select 1 from staff s join auth.users a on a.id = s.id
              where s.live and lower(btrim(a.email)) = lower(btrim(c.email)))
      from contacts c where c.shelter_id = v_shelter
  )
  select p.k, p.id, p.nm, p.live from people p
   where p.live or p.k = 'user' or exists (select 1 from named n where n.cid = p.id)
   order by lower(p.nm), p.id;
end;
$$;

-- What is owed: every standing bill a person paid that no live remittance covers. A refund bill counts against the total.
create or replace function public.bills_owed()
  returns table (payee_kind text, payee_id uuid, payee_name text, bill_id uuid, bill_date date, bill_period date,
                 amount numeric, supplier_name text, note text)
  language plpgsql stable security definer set search_path = public
as $$
begin
  if not coalesce((select has_permission('bills.reimburse')), false) then
    raise exception 'remittance.not_allowed' using errcode = '42501';
  end if;
  return query
  select case when b.paid_by_user_id is not null then 'user' else 'contact' end,
         coalesce(b.paid_by_user_id, b.paid_by_contact_id),
         coalesce(c.name, login_display_name(b.paid_by_user_id)),
         b.id, b.bill_date, b.bill_period, b.amount, s.name, b.note
    from bills b
    left join contacts c on c.id = b.paid_by_contact_id
    left join suppliers s on s.id = b.supplier_id
   where b.shelter_id = current_shelter_id() and b.voided_at is null
     and (b.paid_by_user_id is not null or b.paid_by_contact_id is not null)
     and not exists (select 1 from bill_remittance_bills i where i.bill_id = b.id and not i.undone)
   order by 3, 2, b.bill_date nulls last, b.created_at;
end;
$$;

-- Past remittances, newest first, undone ones included, each with its bills and how many slip pages it holds.
create or replace function public.bill_remittance_list()
  returns table (id uuid, payee_kind text, payee_id uuid, payee_name text, paid_on date, amount numeric, note text,
                 undone_at timestamptz, undo_reason text, bills jsonb, slip_count integer)
  language plpgsql stable security definer set search_path = public
as $$
begin
  if not coalesce((select has_permission('bills.reimburse')), false) then
    raise exception 'remittance.not_allowed' using errcode = '42501';
  end if;
  return query
  select r.id, case when r.paid_to_user_id is not null then 'user' else 'contact' end,
         coalesce(r.paid_to_user_id, r.paid_to_contact_id),
         coalesce(c.name, login_display_name(r.paid_to_user_id)),
         r.paid_on, r.amount, r.note, r.undone_at, r.undo_reason,
         (select jsonb_agg(jsonb_build_object('bill_id', b.id, 'bill_date', b.bill_date, 'bill_period', b.bill_period,
                   'amount', i.amount, 'supplier_name', s.name, 'note', b.note) order by b.bill_date nulls last, b.id)
            from bill_remittance_bills i join bills b on b.id = i.bill_id left join suppliers s on s.id = b.supplier_id
           where i.remittance_id = r.id),
         (select count(*)::int from attachments a where a.owner_type::text = 'bill_remittance' and a.owner_id = r.id)
    from bill_remittances r left join contacts c on c.id = r.paid_to_contact_id
   where r.shelter_id = current_shelter_id()
   order by r.paid_on desc, r.created_at desc;
end;
$$;

-- Repay one person for whole bills. The amount is the sum of the bills. p_expected, when sent, is what the screen showed:
-- a bill that changed in between refuses the save instead of recording a figure nobody saw.
create or replace function public.remit_bills(p_bill_ids uuid[], p_user_id uuid default null, p_contact_id uuid default null,
                                              p_paid_on date default null, p_note text default null, p_expected numeric default null)
  returns uuid
  language plpgsql security definer set search_path = public
as $$
declare
  v_shelter uuid := current_shelter_id();
  v_ids uuid[];
  v_count integer;
  v_total numeric;
  v_id uuid;
begin
  if not coalesce((select has_permission('bills.reimburse')), false) then
    raise exception 'remittance.not_allowed' using errcode = '42501';
  end if;
  if num_nonnulls(p_user_id, p_contact_id) <> 1 then
    raise exception 'remittance.payee_needed';
  end if;
  select array_agg(distinct x) into v_ids from unnest(p_bill_ids) x where x is not null;
  if v_ids is null then
    raise exception 'remittance.bills_needed';
  end if;
  perform 1 from bills b where b.id = any (v_ids) order by b.id for update;
  select count(*), sum(b.amount) into v_count, v_total from bills b
   where b.id = any (v_ids) and b.shelter_id = v_shelter and b.voided_at is null
     and b.paid_by_user_id is not distinct from p_user_id and b.paid_by_contact_id is not distinct from p_contact_id;
  if v_count <> cardinality(v_ids) then
    raise exception 'remittance.bill_not_owed_to_payee';
  end if;
  if exists (select 1 from bill_remittance_bills i where i.bill_id = any (v_ids) and not i.undone) then
    raise exception 'remittance.bill_already_repaid';
  end if;
  if v_total < 0 then
    raise exception 'remittance.nothing_owed';
  end if;
  if p_expected is not null and p_expected <> v_total then
    raise exception 'remittance.total_changed';
  end if;
  insert into bill_remittances (shelter_id, paid_to_user_id, paid_to_contact_id, paid_on, amount, note)
  values (v_shelter, p_user_id, p_contact_id, coalesce(p_paid_on, current_date), v_total, nullif(btrim(coalesce(p_note, '')), ''))
  returning bill_remittances.id into v_id;
  insert into bill_remittance_bills (remittance_id, bill_id, shelter_id, amount)
  select v_id, b.id, v_shelter, b.amount from bills b where b.id = any (v_ids);
  return v_id;
end;
$$;

create or replace function public.undo_bill_remittance(p_id uuid, p_reason text)
  returns boolean
  language plpgsql security definer set search_path = public
as $$
declare v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if not coalesce((select has_permission('bills.reimburse')), false) then
    raise exception 'remittance.not_allowed' using errcode = '42501';
  end if;
  if v_reason is null then
    raise exception 'remittance.reason_needed';
  end if;
  update bill_remittances set undone_at = now(), undone_by = auth.uid(), undo_reason = v_reason
   where id = p_id and shelter_id = current_shelter_id() and undone_at is null;
  if not found then
    return false;
  end if;
  update bill_remittance_bills set undone = true where remittance_id = p_id;
  return true;
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. The transfer slip
-- ---------------------------------------------------------------------------
alter table public.attachments drop constraint if exists attachments_report_on_visit_only;
alter table public.attachments add constraint attachments_report_on_visit_only check (
  (purpose = 'bill' or purpose = 'retired_bill' or (purpose = 'report' and owner_type = 'clinic_visit')
     or (purpose = 'payment_slip' and owner_type::text in ('bill', 'bill_remittance')))
  and (owner_type::text <> 'bill_remittance' or purpose = 'payment_slip'));

CREATE OR REPLACE FUNCTION public.bill_owner_can(p_owner_type attachment_owner_type, p_write boolean)
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$
  select case p_owner_type::text
    when 'clinic_visit' then coalesce((select has_permission('medical.visits', case when p_write then 'edit' else 'read' end)), false)
    when 'stock_receipt' then coalesce((select has_permission('stock.delivery')), false)
      or (not p_write and coalesce((select has_permission('reports.expenses', 'read')), false))
    when 'stock_delivery' then coalesce((select has_permission('stock.delivery')), false)
      or (not p_write and coalesce((select has_permission('reports.expenses', 'read')), false))
    when 'bill_inbox' then coalesce((select can_use_bills_inbox()), false) or coalesce((select has_permission('stock.delivery')), false)
    when 'bill' then coalesce((select has_permission('bills.all')), false)
      or (not p_write and coalesce((select has_permission('reports.expenses', 'read')), false))
    when 'bill_remittance' then coalesce((select has_permission('bills.reimburse')), false)
    else false
  end;
$function$;

CREATE OR REPLACE FUNCTION public.record_attachment(p_owner_type attachment_owner_type, p_owner_id uuid, p_drive_file_id text, p_file_name text DEFAULT NULL::text, p_sub_folder text DEFAULT NULL::text, p_date_taken date DEFAULT NULL::date, p_adoption_update_id uuid DEFAULT NULL::uuid, p_purpose text DEFAULT 'bill'::text, p_media_kind text DEFAULT 'photo'::text)
 RETURNS TABLE(attachment attachments, is_profile boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_attachment attachments;
  v_is_profile boolean := false;
  v_allowed boolean;
  v_medical boolean := lower(btrim(coalesce(p_sub_folder, ''), E' \t\r\n\f\v')) = 'medical';
  v_is_picture boolean;
  v_illustrates boolean := false;
begin
  if p_purpose is null or p_purpose not in ('bill', 'report', 'payment_slip') or (p_purpose = 'report' and p_owner_type <> 'clinic_visit') or (p_purpose = 'payment_slip' and p_owner_type::text not in ('bill', 'bill_remittance'))
     or (p_owner_type::text = 'bill_remittance' and p_purpose <> 'payment_slip') then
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
    when 'bill' then coalesce((select bill_owner_can(p_owner_type, true)), false)
    when 'bill_remittance' then coalesce((select bill_owner_can(p_owner_type, true)), false)
    else false
  end;

  if not v_allowed then
    raise exception 'attachment.add_not_allowed';
  end if;

  if p_owner_type::text = 'event' and not exists (select 1 from fundraising_events e where e.id = p_owner_id) then
    raise exception 'attachment.event_not_found';
  end if;

  if p_owner_type::text = 'bill_remittance' and not exists (
    select 1 from bill_remittances r where r.id = p_owner_id and r.undone_at is null and r.shelter_id = current_shelter_id()
  ) then
    raise exception 'attachment.remittance_not_found';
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
$function$;

-- ---------------------------------------------------------------------------
-- 7. Grants and owners
-- ---------------------------------------------------------------------------
revoke all on function public.save_bill(jsonb, jsonb), public.bill_payees(), public.bills_owed(), public.bill_remittance_list(),
  public.remit_bills(uuid[], uuid, uuid, date, text, numeric), public.undo_bill_remittance(uuid, text) from public, anon;
grant execute on function public.save_bill(jsonb, jsonb), public.bill_payees(), public.bills_owed(), public.bill_remittance_list(),
  public.remit_bills(uuid[], uuid, uuid, date, text, numeric), public.undo_bill_remittance(uuid, text) to authenticated, service_role;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.save_bill(jsonb, jsonb) owner to rls_definer;
    alter function public.bills_owed() owner to rls_definer;
    alter function public.bill_remittance_list() owner to rls_definer;
    alter function public.remit_bills(uuid[], uuid, uuid, date, text, numeric) owner to rls_definer;
    alter function public.undo_bill_remittance(uuid, text) owner to rls_definer;
    alter function public.record_attachment(attachment_owner_type, uuid, text, text, text, date, uuid, text, text) owner to rls_definer;
  end if;
end $$;

notify pgrst, 'reload schema';
