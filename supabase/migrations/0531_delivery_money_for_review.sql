-- consumer: src/app/bills/page.tsx
-- #bdsln step 4: the reviewer of a delivery's invoice needs to know which of its items still exist. 0530's function, with the
-- Bills activity added. String literals carry no semicolon and no double dash. Re-runnable.
create or replace function public.delivery_money(p_deliveries uuid[])
  returns table (delivery_id uuid, receipt_id uuid, price numeric, total numeric, state text)
  language sql stable security definer set search_path = public
as $$
  select r.delivery_id, r.id,
         coalesce(l.amount, (select (e ->> 'amount')::numeric from jsonb_array_elements(c.prefill -> 'lines') e
                              where e ->> 'stock_receipt_id' = r.id::text limit 1)),
         coalesce(l.total, c.amount),
         case when l.bill_id is not null then 'billed' when c.id is not null then 'waiting' end
    from stock_receipts r
    left join lateral (select bl.amount, b.id as bill_id, b.amount as total from bill_lines bl join bills b on b.id = bl.bill_id
                        where bl.stock_receipt_id = r.id and b.voided_at is null limit 1) l on true
    left join lateral (select i.id, i.amount, i.prefill from bills_inbox i
                        where i.delivery_id = r.delivery_id and i.bill_id is null and i.rejected_at is null
                        order by i.created_at desc limit 1) c on true
   where r.delivery_id = any (p_deliveries) and r.shelter_id = current_shelter_id()
     and ((select has_permission('stock.delivery')) or (select has_permission('stock.purchasing')) or (select has_permission('bills.all')));
$$;

do $
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.delivery_money(uuid[]) owner to rls_definer;
  end if;
end $;

notify pgrst, 'reload schema';
