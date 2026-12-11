-- consumer: none
-- #bedit, schema half. Nothing reads these columns yet; the correction path,
-- the void screen and the entry-time warning are built on top of this.
--
-- ORDER MATTERS: the audit triggers come FIRST, before any column, so that
-- there is never a moment when a bill can be changed and its before-image is
-- not kept. general_bills and utility_bills had no audit trigger until now.
-- Written to be safely re-runnable.

-- 1. Audit trail, exactly as record_audit()'s other siblings (0121, 0510, 0516).
drop trigger if exists audit_general_bills on public.general_bills;
create trigger audit_general_bills
  after insert or update or delete on public.general_bills
  for each row execute function record_audit();

drop trigger if exists audit_utility_bills on public.utility_bills;
create trigger audit_utility_bills
  after insert or update or delete on public.utility_bills
  for each row execute function record_audit();

-- 2. Columns, on both tables.
alter table public.general_bills
  add column if not exists correction_reason text,
  add column if not exists voided_at timestamptz,
  add column if not exists voided_by uuid references auth.users (id) on delete set null,
  add column if not exists void_reason text,
  add column if not exists duplicate_of uuid references public.general_bills (id),
  add column if not exists vat_amount numeric(12, 2);

alter table public.utility_bills
  add column if not exists correction_reason text,
  add column if not exists voided_at timestamptz,
  add column if not exists voided_by uuid references auth.users (id) on delete set null,
  add column if not exists void_reason text,
  add column if not exists duplicate_of uuid references public.utility_bills (id),
  add column if not exists vat_amount numeric(12, 2);

-- 3. Rules the database can hold cheaply. Deliberately NO check tying
-- vat_amount to amount (see the decision file).
do $$
declare t text;
begin
  foreach t in array array['general_bills', 'utility_bills'] loop
    execute format('alter table public.%I drop constraint if exists %I', t, t || '_vat_sane');
    execute format('alter table public.%I add constraint %I check (vat_amount is null or (vat_amount >= 0 and vat_amount <= amount))', t, t || '_vat_sane');
    execute format('alter table public.%I drop constraint if exists %I', t, t || '_void_has_reason');
    execute format('alter table public.%I add constraint %I check ((voided_at is null and void_reason is null and voided_by is null) or (voided_at is not null and void_reason is not null and btrim(void_reason) <> %L))', t, t || '_void_has_reason', '');
    execute format('alter table public.%I drop constraint if exists %I', t, t || '_not_own_duplicate');
    execute format('alter table public.%I add constraint %I check (duplicate_of is null or duplicate_of <> id)', t, t || '_not_own_duplicate');
  end loop;
end $$;

-- A voided bill stays voided: its void fields cannot change or be cleared.
create or replace function public.bills_void_once()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if old.voided_at is not null and (
       new.voided_at is distinct from old.voided_at
    or new.voided_by is distinct from old.voided_by
    or new.void_reason is distinct from old.void_reason) then
    raise exception 'a voided bill cannot be voided again or restored' using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists bills_void_once on public.general_bills;
create trigger bills_void_once before update on public.general_bills
  for each row execute function public.bills_void_once();
drop trigger if exists bills_void_once on public.utility_bills;
create trigger bills_void_once before update on public.utility_bills
  for each row execute function public.bills_void_once();

-- 4. What each column means, in plain words.
do $$
declare t text;
begin
  foreach t in array array['general_bills', 'utility_bills'] loop
    execute format('comment on column public.%I.correction_reason is %L', t, 'Why the bill was last corrected, in the person''s own words. Empty on the original entry; the app refuses an empty reason when someone edits.');
    execute format('comment on column public.%I.voided_at is %L', t, 'When the bill was voided (struck out as not a real bill, e.g. a duplicate). A voided bill is kept, never deleted. Empty means the bill stands.');
    execute format('comment on column public.%I.voided_by is %L', t, 'Who voided it.');
    execute format('comment on column public.%I.void_reason is %L', t, 'Why it was voided, in the person''s words. Required whenever the bill is voided.');
    execute format('comment on column public.%I.duplicate_of is %L', t, 'If this bill was entered twice, the other bill it duplicates (the one that was kept).');
    execute format('comment on column public.%I.vat_amount is %L', t, 'The VAT printed on the invoice, in baht. Amount stays the gross total; net is worked out (amount minus VAT), never typed. Empty when the invoice states none.');
  end loop;
end $$;

notify pgrst, 'reload schema';
