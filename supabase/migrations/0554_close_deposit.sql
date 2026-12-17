-- consumer: src/app/management/expenses/deposits/page.tsx, src/app/management/expenses/page.tsx, src/app/bills/list/page.tsx
-- #bdpst t10. Close a deposit that will never settle. docs/decisions/2026-12-16-unsettled-deposit.md.
--   A closing entry is a bill with a total of 0, dated the day of the decision: a Deposit line of minus the balance naming the deposit
--   bill, and a line of plus the balance on the chosen type, with the reason as its note. No earlier month is re-typed and no total moves.
--   save_bill() asks bills.all, so closing has its own function, which asks only bills.deposit_close.
--   Only a positive balance can be closed. Voiding the closing entry reopens the deposit.
-- Refusals are keys. Re-runnable.

-- The activity and the card (given to no role: Lutan assigns it in Who does what). The card also reads the expense pages,
-- because the deposits report asks reports.expenses.
select set_config('request.headers', json_build_object('x-shelter-id', (select id::text from shelters order by created_at, id limit 1))::text, true);
insert into permission_activities (key, kind, area, sort)
values ('bills.deposit_close', 'yesno', 'maintenance', 108)
on conflict (key) do update set kind = excluded.kind, area = excluded.area, sort = excluded.sort;
insert into card_grants (card, activity, level) values
  ('close_deposits', 'bills.deposit_close', 2), ('close_deposits', 'reports.expenses', 1)
on conflict (card, activity) do update set level = excluded.level;
insert into card_features (card, feature_id)
select 'close_deposits', f.id from features f where f.key = 'finances_and_reports'
on conflict (card) do update set feature_id = excluded.feature_id;
select set_config('request.headers', '', true);

alter table public.bills add column if not exists is_closing_entry boolean not null default false;
comment on column public.bills.is_closing_entry is 'Made by close_deposit: moves an unsettled deposit onto a real type. Total 0, and it has no receipt on purpose.';

create or replace function public.close_deposit(p_bill uuid, p_kind uuid, p_reason text, p_expected numeric)
  returns uuid
  language plpgsql security definer set search_path = public
as $$
declare
  v_shelter uuid := current_shelter_id();
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_dep record;
  v_line record;
  v_deposit_kind uuid;
  v_balance numeric;
  v_id uuid;
begin
  if not coalesce((select has_permission('bills.deposit_close')), false) then
    raise exception 'deposit.close_not_allowed' using errcode = '42501';
  end if;
  if v_reason is null then
    raise exception 'deposit.reason_needed';
  end if;
  -- The lock makes two presses one after the other, so the second sees a balance of nothing.
  select b.id, b.supplier_id, b.supplier_location_id, b.no_name_on_receipt into v_dep
    from bills b where b.id = p_bill and b.shelter_id = v_shelter and b.voided_at is null for update;
  if not found then
    raise exception 'deposit.not_open';
  end if;
  select l.kind_id, l.premises_id, l.account_id, l.maintenance_id, l.resident_id, l.clinic_visit_id into v_line
    from bill_lines l join bill_kinds k on k.id = l.kind_id
   where l.bill_id = p_bill and k.key = 'deposit' and l.deposit_bill_id is null and l.amount > 0
   order by l.amount desc, l.position limit 1;
  if not found then
    raise exception 'deposit.not_open';
  end if;
  v_deposit_kind := v_line.kind_id;
  -- The same sum open_deposits() makes.
  select coalesce(sum(l.amount), 0) into v_balance
    from bill_lines l join bills b on b.id = l.bill_id join bill_kinds k on k.id = l.kind_id
   where k.key = 'deposit' and b.voided_at is null and b.shelter_id = v_shelter
     and ((l.bill_id = p_bill and l.deposit_bill_id is null) or l.deposit_bill_id = p_bill);
  if v_balance <= 0 then
    raise exception 'deposit.not_open';
  end if;
  if p_expected is distinct from v_balance then
    raise exception 'deposit.balance_changed';
  end if;
  if not exists (select 1 from bill_kinds k where k.id = p_kind and k.shelter_id = v_shelter and k.archived_at is null
                    and k.key not in ('deposit', 'discount', 'unallocated')) then
    raise exception 'deposit.kind_needed';
  end if;

  insert into bills (shelter_id, supplier_id, supplier_location_id, no_name_on_receipt, bill_date, date_precision, amount, note, is_closing_entry)
  values (v_shelter, v_dep.supplier_id, v_dep.supplier_location_id, v_dep.no_name_on_receipt or v_dep.supplier_id is null,
          (now() at time zone 'Asia/Bangkok')::date, 'day', 0, v_reason, true)
  returning bills.id into v_id;
  insert into bill_lines (shelter_id, bill_id, position, kind_id, description, amount, vat_applicable, deposit_bill_id,
                          premises_id, account_id, maintenance_id, resident_id, clinic_visit_id)
  values
    (v_shelter, v_id, 1, v_deposit_kind, v_reason, -v_balance, false, p_bill,
     v_line.premises_id, v_line.account_id, v_line.maintenance_id, v_line.resident_id, v_line.clinic_visit_id),
    (v_shelter, v_id, 2, p_kind, v_reason, v_balance, false, null,
     v_line.premises_id, v_line.account_id, v_line.maintenance_id, v_line.resident_id, v_line.clinic_visit_id);
  return v_id;
end;
$$;

-- What the deposits report offers as "the real type". bill_kinds is not readable to every login holding the card.
create or replace function public.deposit_close_kinds()
  returns table (id uuid, label text, parent_label text)
  language plpgsql stable security definer set search_path = public
as $$
begin
  if not coalesce((select has_permission('bills.deposit_close')), false) then
    raise exception 'deposit.close_not_allowed' using errcode = '42501';
  end if;
  return query
  select k.id, k.label, p.label
    from bill_kinds k left join bill_kinds p on p.id = k.parent_id
   where k.shelter_id = current_shelter_id() and k.archived_at is null and k.key not in ('deposit', 'discount', 'unallocated')
   order by coalesce(p.sort, k.sort), k.parent_id nulls first, k.sort, k.label;
end;
$$;

-- So the expense pages can say "closing entry" rather than "no receipt". They cannot read bills themselves.
create or replace function public.closing_entry_ids()
  returns setof uuid
  language plpgsql stable security definer set search_path = public
as $$
begin
  if not coalesce((select has_permission('reports.expenses', 'read')), false) then
    raise exception 'reports.expenses is needed to read the expense report' using errcode = '42501';
  end if;
  return query select b.id from bills b where b.shelter_id = current_shelter_id() and b.is_closing_entry and b.voided_at is null;
end;
$$;

revoke all on function public.close_deposit(uuid, uuid, text, numeric), public.deposit_close_kinds(), public.closing_entry_ids() from public, anon;
grant execute on function public.close_deposit(uuid, uuid, text, numeric), public.deposit_close_kinds(), public.closing_entry_ids() to authenticated, service_role;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.close_deposit(uuid, uuid, text, numeric) owner to rls_definer;
    alter function public.deposit_close_kinds() owner to rls_definer;
    alter function public.closing_entry_ids() owner to rls_definer;
  end if;
end $$;

notify pgrst, 'reload schema';
