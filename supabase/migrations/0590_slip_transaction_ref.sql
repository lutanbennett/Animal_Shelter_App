-- consumer: src/app/bills/actions.ts, src/app/bills/BillsInbox.tsx, src/components/BillPhotosSection.tsx, src/app/bills/owed/OwedView.tsx, src/lib/bills/slip-ref.ts, src/app/api/bills/[kind]/[id]/route.ts
-- #bphfl t16. A slip's own transaction reference decides whether two slips are one payment. A person confirms; nothing is dropped silently.
--   * WHERE IT LIVES: attachments.slip_ref, on the slip's own file row. A waiting slip's files, an attached slip's and a repayment's are all
--     attachments rows, and attach / make-bill / repay only change owner_type and owner_id, so the reference follows the slip with no code.
--   * ONE tidied form, normalize_slip_ref(): spaces, dashes and case removed; Kbank's letter O / I / l read as 0 / 1 in the digit positions
--     (the same repair as scripts/lib/slip-parse.mjs fixKbankId; scripts/lib/slip-ref.test.mjs holds the two together).
--   * NOT UNIQUE ON PURPOSE: a hard refusal would lose a real slip whose ID was mistyped. The functions refuse a second slip with the same ID
--     unless the person says keep both; that choice is stored (slip_ref_both_reason) and shown. Per shelter.
--   * A slip with no reference stays as it is: no backfill.
-- Re-runnable. To undo, in a new file: drop the functions, the index and the two columns.
alter table public.attachments add column if not exists slip_ref text check (slip_ref is null or length(slip_ref) between 6 and 60);
alter table public.attachments add column if not exists slip_ref_both_reason text check (slip_ref_both_reason is null or length(slip_ref_both_reason) <= 300);
comment on column public.attachments.slip_ref is 'The slip''s own bank transaction reference, tidied by normalize_slip_ref() (0590). Optional. Not unique: see slip_ref_both_reason.';
comment on column public.attachments.slip_ref_both_reason is 'Why a second slip with the same reference was kept on purpose (0590).';
create index if not exists attachments_slip_ref_idx on public.attachments (shelter_id, slip_ref) where slip_ref is not null;

create or replace function public.normalize_slip_ref(p text) returns text
language plpgsql immutable set search_path = public as $$
declare s text; head text; tail text;
begin
  s := upper(regexp_replace(coalesce(p, ''), '[^A-Za-z0-9]', '', 'g'));
  if s = '' then return null; end if;
  -- Kbank: 12 digits, 3 letters, 4 to 6 characters; OCR reads 0 as O and 1 as I or l in the digit positions.
  if s ~ '^[0-9OIL]{12}[A-Z]{3}[A-Z0-9]{4,6}$' then
    head := translate(substr(s, 1, 12), 'OIL', '011');
    tail := translate(substr(s, 16), 'OIL', '011');
    s := head || substr(s, 13, 3) || tail;
  end if;
  return s;
end $$;

-- Who already holds this reference in the caller's shelter. The caller learns a name-free kind and id only when it may open the holder.
create or replace function public.slip_ref_holders(p_ref text, p_except_owner uuid default null)
returns table (holder_kind text, holder_id uuid, may_open boolean, holder_date date, holder_amount numeric, kept_both_reason text)
language plpgsql security definer stable set search_path = public as $$
declare v_ref text := normalize_slip_ref(p_ref); v_shelter uuid := current_shelter_id();
begin
  if v_ref is null or v_shelter is null then return; end if;
  return query
  select case a.owner_type::text when 'bill_inbox' then 'waiting' when 'bill' then 'bill' else 'repayment' end,
         a.owner_id,
         case a.owner_type::text when 'bill_inbox' then coalesce((select may_see_bill_card(a.owner_id)), false)
              else coalesce((select has_permission('bills.all')), false) end,
         null::date, null::numeric, a.slip_ref_both_reason
    from attachments a
   where a.shelter_id = v_shelter and a.slip_ref = v_ref
     and (a.purpose = 'payment_slip' or a.owner_type::text = 'bill_inbox') and (p_except_owner is null or a.owner_id <> p_except_owner);
end $$;

-- Fills the date and amount only for a holder the caller may open.
create or replace function public.slip_ref_check(p_ref text, p_except_owner uuid default null)
returns table (holder_kind text, holder_id uuid, may_open boolean, holder_date date, holder_amount numeric, kept_both_reason text)
language plpgsql security definer stable set search_path = public as $$
begin
  if not (coalesce((select has_permission('bills.all')), false) or coalesce((select has_permission('bills.record')), false)) then
    raise exception 'bill.save_not_allowed' using errcode = '42501';
  end if;
  return query
  select h.holder_kind, case when h.may_open then h.holder_id end, h.may_open,
         case when h.may_open then (case h.holder_kind
              when 'waiting' then (select i.bill_date from bills_inbox i where i.id = h.holder_id)
              when 'bill' then (select b.bill_date from bills b where b.id = h.holder_id)
              else (select r.paid_on from bill_remittances r where r.id = h.holder_id) end) end,
         case when h.may_open then (case h.holder_kind
              when 'waiting' then (select i.amount from bills_inbox i where i.id = h.holder_id)
              when 'bill' then (select b.amount from bills b where b.id = h.holder_id)
              else (select r.amount from bill_remittances r where r.id = h.holder_id) end) end,
         h.kept_both_reason
    from slip_ref_holders(p_ref, p_except_owner) h;
end $$;

-- Sets (or clears) the reference on one slip file. Refuses with bill.slip_ref_duplicate when another slip holds it, unless p_keep_both.
create or replace function public.set_slip_ref(p_attachment uuid, p_ref text, p_keep_both boolean default false, p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_ref text := normalize_slip_ref(p_ref); a attachments%rowtype;
begin
  if not (coalesce((select has_permission('bills.all')), false) or coalesce((select has_permission('bills.record')), false)) then
    raise exception 'bill.save_not_allowed' using errcode = '42501';
  end if;
  select * into a from attachments where id = p_attachment and shelter_id = current_shelter_id() and (purpose = 'payment_slip' or owner_type::text = 'bill_inbox');
  if not found then raise exception 'bill.card_done'; end if;
  if a.owner_type::text = 'bill_inbox' then
    if not (public.may_see_bill_card(a.owner_id) and public.bill_card_open(a.owner_id)) then raise exception 'bill.card_done'; end if;
  elsif not coalesce((select has_permission('bills.all')), false) then
    raise exception 'bill.save_not_allowed' using errcode = '42501';
  end if;
  if v_ref is not null and length(v_ref) < 6 then raise exception 'bill.slip_ref_short'; end if;
  if v_ref is not null and not coalesce(p_keep_both, false)
     and exists (select 1 from attachments o where o.shelter_id = a.shelter_id and o.slip_ref = v_ref and (o.purpose = 'payment_slip' or o.owner_type::text = 'bill_inbox') and o.id <> a.id) then
    raise exception 'bill.slip_ref_duplicate' using errcode = '23505';
  end if;
  update attachments set slip_ref = v_ref,
         slip_ref_both_reason = case when v_ref is not null and coalesce(p_keep_both, false)
                                     then coalesce(nullif(btrim(coalesce(p_reason, '')), ''), 'kept both by a person') end
   where id = a.id;
end $$;

-- A waiting card: the reference goes on its first slip file (a card's pages are one slip).
drop function if exists public.mark_bill_card_slip(uuid, boolean, text);
create or replace function public.mark_bill_card_slip(p_card uuid, p_is_slip boolean, p_payee text default null, p_ref text default null, p_keep_both boolean default false)
returns void language plpgsql security definer set search_path = public as $$
declare v_att uuid;
begin
  if not (coalesce((select has_permission('bills.all')), false) or coalesce((select has_permission('bills.record')), false)) then
    raise exception 'bill.save_not_allowed' using errcode = '42501';
  end if;
  if not (public.may_see_bill_card(p_card) and public.bill_card_open(p_card)) then
    raise exception 'bill.card_done';
  end if;
  update bills_inbox
     set is_slip = coalesce(p_is_slip, false),
         slip_payee = case when coalesce(p_is_slip, false) then nullif(btrim(coalesce(p_payee, '')), '') else null end
   where id = p_card and shelter_id = current_shelter_id() and bill_id is null and rejected_at is null and prefill is null and delivery_id is null;
  if not found then raise exception 'bill.card_done'; end if;
  if not coalesce(p_is_slip, false) then
    update attachments set slip_ref = null, slip_ref_both_reason = null where owner_type::text = 'bill_inbox' and owner_id = p_card and shelter_id = current_shelter_id();
  elsif nullif(btrim(coalesce(p_ref, '')), '') is not null then
    select id into v_att from attachments where owner_type::text = 'bill_inbox' and owner_id = p_card and shelter_id = current_shelter_id() order by uploaded_at, id limit 1;
    if v_att is not null then perform set_slip_ref(v_att, p_ref, p_keep_both); end if;
  end if;
end $$;

-- The bulk load: has this shelter already got this reference? Service role only; a second run skips what is there.
create or replace function public.slip_ref_exists(p_shelter uuid, p_ref text) returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from attachments a where a.shelter_id = p_shelter and a.slip_ref = normalize_slip_ref(p_ref) and (a.purpose = 'payment_slip' or a.owner_type::text = 'bill_inbox'));
$$;

revoke all on function public.normalize_slip_ref(text) from public, anon;
revoke all on function public.slip_ref_holders(text, uuid) from public, anon, authenticated;
revoke all on function public.slip_ref_check(text, uuid) from public, anon;
revoke all on function public.set_slip_ref(uuid, text, boolean, text) from public, anon;
revoke all on function public.mark_bill_card_slip(uuid, boolean, text, text, boolean) from public, anon;
revoke all on function public.slip_ref_exists(uuid, text) from public, anon, authenticated;
grant execute on function public.normalize_slip_ref(text) to authenticated, service_role;
grant execute on function public.slip_ref_check(text, uuid) to authenticated, service_role;
grant execute on function public.set_slip_ref(uuid, text, boolean, text) to authenticated, service_role;
grant execute on function public.mark_bill_card_slip(uuid, boolean, text, text, boolean) to authenticated, service_role;
grant execute on function public.slip_ref_holders(text, uuid) to service_role;
grant execute on function public.slip_ref_exists(uuid, text) to service_role;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.slip_ref_holders(text, uuid) owner to rls_definer;
    alter function public.slip_ref_check(text, uuid) owner to rls_definer;
    alter function public.set_slip_ref(uuid, text, boolean, text) owner to rls_definer;
    alter function public.mark_bill_card_slip(uuid, boolean, text, text, boolean) owner to rls_definer;
    alter function public.slip_ref_exists(uuid, text) owner to rls_definer;
  end if;
end $$;
