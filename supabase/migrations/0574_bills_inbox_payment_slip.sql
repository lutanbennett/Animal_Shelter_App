-- consumer: src/app/bills/page.tsx, src/app/bills/actions.ts, src/app/bills/BillsInbox.tsx
-- #bphfl t14. A payment slip WAITS in the Bills inbox until a person attaches it to a bill. Lutan, 2026-12-18: payments are subordinate to bills.
--   * bills_inbox.is_slip marks a card as a payment slip. slip_payee is the payee a person typed when they marked it (optional).
--   * A slip NEVER becomes a bill: a trigger refuses bill_id on a slip unless attach_slip_to_bill() set it, so finalise_bill_card() on a slip fails and rolls back.
--   * attach_slip_to_bill(card, bill): a bills.all holder confirms; the card's files move onto the bill as purpose 'payment_slip', the card leaves the queue.
--   * mark_bill_card_slip(card, is_slip, payee): the card's own recorder or a bills.all holder marks or unmarks it while it still waits.
-- A slip that matches nothing stays in the queue: that is the missing-receipt chase list. No new card; no change to supplier_payees (t15 stays open: decision file).
-- Re-runnable. To undo, in a new file: drop the two functions and trigger, then the two columns.
alter table public.bills_inbox add column if not exists is_slip boolean not null default false;
alter table public.bills_inbox add column if not exists slip_payee text check (slip_payee is null or length(slip_payee) <= 200);
comment on column public.bills_inbox.is_slip is 'A payment slip waiting to be attached to a bill (0574). A slip never becomes a bill.';
comment on column public.bills_inbox.slip_payee is 'The payee typed when the card was marked a slip (0574); optional. Read by nothing yet (t15 would learn it).';

create or replace function public.bills_inbox_slip_never_a_bill() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.is_slip and new.bill_id is not null and old.bill_id is null
     and coalesce(current_setting('app.slip_attach', true), '') <> new.id::text then
    raise exception 'bill.slip_never_a_bill' using errcode = '23514';
  end if;
  return new;
end $$;
drop trigger if exists bills_inbox_slip_never_a_bill on public.bills_inbox;
create trigger bills_inbox_slip_never_a_bill before update on public.bills_inbox
  for each row execute function public.bills_inbox_slip_never_a_bill();

create or replace function public.mark_bill_card_slip(p_card uuid, p_is_slip boolean, p_payee text default null)
returns void language plpgsql security definer set search_path = public as $$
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
end $$;

create or replace function public.attach_slip_to_bill(p_card uuid, p_bill uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not coalesce((select has_permission('bills.all')), false) then
    raise exception 'bill.save_not_allowed' using errcode = '42501';
  end if;
  perform 1 from bills_inbox where id = p_card and shelter_id = current_shelter_id() and is_slip and bill_id is null and rejected_at is null for update;
  if not found then raise exception 'bill.card_done'; end if;
  perform 1 from bills where id = p_bill and shelter_id = current_shelter_id() and voided_at is null;
  if not found then raise exception 'bill.not_found'; end if;
  update attachments set owner_type = 'bill', owner_id = p_bill, purpose = 'payment_slip'
   where owner_type::text = 'bill_inbox' and owner_id = p_card;
  perform set_config('app.slip_attach', p_card::text, true);
  update bills_inbox set bill_id = p_bill where id = p_card;
  perform set_config('app.slip_attach', '', true);
end $$;

revoke all on function public.mark_bill_card_slip(uuid, boolean, text) from public, anon;
revoke all on function public.attach_slip_to_bill(uuid, uuid) from public, anon;
grant execute on function public.mark_bill_card_slip(uuid, boolean, text) to authenticated, service_role;
grant execute on function public.attach_slip_to_bill(uuid, uuid) to authenticated, service_role;

-- Run as rls_definer like every bills function (0529); the tenancy check wants the owner in this same file (0575 applied the same to dev, re-runnable).
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.mark_bill_card_slip(uuid, boolean, text) owner to rls_definer;
    alter function public.attach_slip_to_bill(uuid, uuid) owner to rls_definer;
  end if;
end $$;
