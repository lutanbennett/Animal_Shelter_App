-- consumer: src/lib/bills/kinds.ts, src/lib/bills/entry.ts, src/lib/bills/form-options.ts, src/lib/bills/import-load.ts, src/app/bills/settings/page.tsx, src/app/bills/settings/actions.ts, src/app/bills/utilities/page.tsx
-- #kmove t1: the bill-kind tree may nest to any depth, and each kind stores its own behaviour, so a move changes reporting only.
-- docs/decisions/2026-12-13-kind-tree-depth-and-behaviour.md
--   bill_kinds.behaviour   what a kind asks for (visit, delivery, job, utility, general). Set when the kind is made, never by a move.
--   bill_kinds_a_tree      fills behaviour on insert when none is given, and refuses a cycle (bill.kind_cycle).
--   bill_lines_rules       the needs-a-property rule reads behaviour, not the parent's key. Otherwise the 0526 body.
-- String literals carry no semicolon and no double dash. Re-runnable.

alter table public.bill_kinds add column if not exists behaviour text;

-- Back-fill: what tailoringOf() answered before this file: the kind's own key when the code knew it, else the nearest ancestor it
-- knew (five steps at most), else general. Utilities is utility, as the code had it.
with recursive known(key, behaviour) as (
  values ('vet_appointment', 'visit'), ('food', 'delivery'), ('medicine', 'delivery'), ('maintenance', 'job'),
         ('materials', 'general'), ('cleaning_products', 'general'), ('utilities', 'utility'), ('other', 'general')
), walk(id, at_key, up, step) as (
  select id, key, parent_id, 0 from public.bill_kinds where behaviour is null
  union all
  select w.id, p.key, p.parent_id, w.step + 1 from walk w join public.bill_kinds p on p.id = w.up where w.step < 4
), found as (
  select distinct on (w.id) w.id, k.behaviour from walk w join known k on k.key = w.at_key order by w.id, w.step
)
update public.bill_kinds b
   set behaviour = coalesce((select f.behaviour from found f where f.id = b.id), 'general')
 where b.behaviour is null;

alter table public.bill_kinds alter column behaviour set not null;
alter table public.bill_kinds drop constraint if exists bill_kinds_behaviour_known;
alter table public.bill_kinds add constraint bill_kinds_behaviour_known check (behaviour in ('visit', 'delivery', 'job', 'utility', 'general'));
comment on column public.bill_kinds.behaviour is
  'What a bill of this kind asks for: visit, delivery, job, utility (needs a property and a month) or general. Chosen when the kind is made and kept wherever it is moved. An insert that names none takes the known key, else the parent behaviour, else general.';

-- A BEFORE trigger runs ahead of the not null check, so the seeding function and any caller that names no behaviour still works.
create or replace function public.bill_kinds_tree()
  returns trigger
  language plpgsql
  set search_path = public
as $$
declare
  v_up uuid;
  v_seen uuid[] := array[]::uuid[];
  v_parent_shelter uuid;
  v_parent_behaviour text;
begin
  if new.parent_id is not null and (tg_op = 'INSERT' or new.parent_id is distinct from old.parent_id) then
    -- Two moves at once could each look fine and together make a loop, so moves in one shelter take turns.
    perform pg_advisory_xact_lock(hashtextextended('bill_kinds_tree' || coalesce(new.shelter_id::text, ''), 0));
    select shelter_id, behaviour into v_parent_shelter, v_parent_behaviour from bill_kinds where id = new.parent_id;
    if not found or v_parent_shelter is distinct from new.shelter_id then
      raise exception 'bill.kind_parent_unknown';
    end if;
    v_up := new.parent_id;
    while v_up is not null loop
      if v_up = new.id or v_up = any (v_seen) then
        raise exception 'bill.kind_cycle';
      end if;
      v_seen := v_seen || v_up;
      select parent_id into v_up from bill_kinds where id = v_up;
    end loop;
  end if;
  if tg_op = 'INSERT' and new.behaviour is null then
    new.behaviour := coalesce(
      case new.key when 'vet_appointment' then 'visit' when 'food' then 'delivery' when 'medicine' then 'delivery' when 'maintenance' then 'job'
                   when 'materials' then 'general' when 'cleaning_products' then 'general' when 'utilities' then 'utility' when 'other' then 'general' end,
      v_parent_behaviour, 'general');
  end if;
  return new;
end;
$$;

drop trigger if exists bill_kinds_a_tree on public.bill_kinds;
create trigger bill_kinds_a_tree before insert or update on public.bill_kinds
  for each row execute function public.bill_kinds_tree();

create or replace function public.bill_lines_rules()
  returns trigger
  language plpgsql
  set search_path = public
as $$
declare
  v_key text;
  v_behaviour text;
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
    select k.key, k.behaviour into v_key, v_behaviour from bill_kinds k where k.id = new.kind_id;
    if v_behaviour = 'utility' and new.premises_id is null then
      raise exception 'bill.utility_needs_property';
    end if;
    if v_key = 'vet_appointment' and new.resident_id is null then
      raise exception 'bill.treatment_needs_animal';
    end if;
  end if;
  return new;
end;
$$;

notify pgrst, 'reload schema';
