-- consumer: src/lib/bills/save.ts, src/app/bills/list/actions.ts, src/app/bills/list/BillForm.tsx, src/app/bills/BillsInbox.tsx
-- #slgap t4. A person may deliberately make a NEW bill from a payment slip that matches nothing. A slip still never becomes a bill on its own.
--   * 0574's trigger bills_inbox_slip_never_a_bill is NOT touched: it still refuses bill_id on a slip unless app.slip_attach names that card.
--   * make_bill_from_slip(card, bill, lines): one transaction. It saves the bill through save_bill() (no copy of its body), then files the card's
--     files on the bill as purpose payment_slip and stamps the card, the same way attach_slip_to_bill() does. Any failure rolls all of it back.
--   * Asks bills.all, which is what save_bill and attach_slip_to_bill both ask. A second press on the same card finds it already dealt with
--     (bill.card_done), so two presses make one bill. The new bill has no no_invoice_reason: it still reads as waiting for its invoice (0577).
-- Re-runnable. To undo, in a new file: drop the function.
create or replace function public.make_bill_from_slip(p_card uuid, p_bill jsonb, p_lines jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_bill uuid;
begin
  if not coalesce((select has_permission('bills.all')), false) then
    raise exception 'bill.save_not_allowed' using errcode = '42501';
  end if;
  perform 1 from bills_inbox where id = p_card and shelter_id = current_shelter_id() and is_slip and bill_id is null and rejected_at is null for update;
  if not found or nullif(p_bill ->> 'id', '') is not null then
    raise exception 'bill.card_done';
  end if;
  v_bill := save_bill(p_bill - 'no_invoice_reason', p_lines);
  update attachments set owner_type = 'bill', owner_id = v_bill, purpose = 'payment_slip'
   where owner_type::text = 'bill_inbox' and owner_id = p_card;
  perform set_config('app.slip_attach', p_card::text, true);
  update bills_inbox set bill_id = v_bill where id = p_card;
  perform set_config('app.slip_attach', '', true);
  return v_bill;
end $$;

revoke all on function public.make_bill_from_slip(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.make_bill_from_slip(uuid, jsonb, jsonb) to authenticated, service_role;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.make_bill_from_slip(uuid, jsonb, jsonb) owner to rls_definer;
  end if;
end $$;
