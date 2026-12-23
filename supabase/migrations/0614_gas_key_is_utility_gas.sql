-- consumer: none
-- Corrects 0613, which tested the Gas cost type's key as 'gas'. Seeded shelters key it 'utility_gas' (0416, 0526), so 0613 changed nothing.
-- Lutan, 2026-12-23: gas on a bill is a standard retail purchase (a cylinder from a shop), not a metered supply to a building,
-- so a Gas line does not need a premises. Electricity, Water, Internet, Phone, Waste and the Utilities type itself still do. Re-runnable.
create or replace function public.bill_lines_rules()
  returns trigger
  language plpgsql
  set search_path = public
as $$
declare
  v_key text;
  v_parent text;
  v_dep_ok boolean;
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
  -- 0543: a negative price is a discount or a deposit being applied, and nothing else. A negative line of any other type is refused.
  select k.key into v_key from bill_kinds k where k.id = new.kind_id;
  if new.amount < 0 and v_key not in ('discount', 'deposit') then
    raise exception 'bill.negative_line_kind';
  end if;
  -- 0543: a line may name the deposit it settles. Only a Deposit line can, the deposit must be another live bill of this shelter
  -- that holds a positive Deposit line (the money paid up front), never this bill itself.
  if new.deposit_bill_id is not null then
    if v_key is distinct from 'deposit' then
      raise exception 'bill.deposit_link_kind';
    end if;
    select exists (select 1 from bills d join bill_lines dl on dl.bill_id = d.id join bill_kinds dk on dk.id = dl.kind_id
                    where d.id = new.deposit_bill_id and d.shelter_id = new.shelter_id and d.voided_at is null
                      and d.id <> new.bill_id and dk.key = 'deposit' and dl.amount > 0) into v_dep_ok;
    if not v_dep_ok then
      raise exception 'bill.deposit_unknown';
    end if;
  end if;
  if not new.is_unallocated then
    select k.key, p.key into v_key, v_parent from bill_kinds k left join bill_kinds p on p.id = k.parent_id where k.id = new.kind_id;
    if (v_key = 'utilities' or v_parent = 'utilities') and v_key <> 'utility_gas' and new.premises_id is null then
      raise exception 'bill.utility_needs_property';
    end if;
    if v_key = 'vet_appointment' and new.resident_id is null then
      raise exception 'bill.treatment_needs_animal';
    end if;
  end if;
  return new;
end;
$$;

