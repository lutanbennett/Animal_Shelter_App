-- consumer: src/app/management/expenses/deposits/page.tsx
-- #bdpst t4. Deposits not yet settled, any supplier. A deposit is open while its own Deposit lines plus every line naming it
-- do not add to zero (0543). Voided bills count on neither side. A definer function for the reason expense_report is one:
-- the bill tables are readable only to bills.all, and View expenses (reports.expenses) must see this too.
--
-- DRAFT: not in supabase/migrations yet, because medical-triage holds 0547. Move here as the next free number once it merges.

create or replace function public.open_deposits()
  returns table (
    bill_id uuid, supplier_name text, bill_date date, bill_period text, receipt_file_id text,
    deposit numeric, settled numeric, balance numeric, settlements jsonb
  )
  language plpgsql stable security definer set search_path = public
as $$
begin
  if not coalesce((select has_permission('reports.expenses', 'read')), false) then
    raise exception 'reports.expenses is needed to read the open deposits' using errcode = '42501';
  end if;

  return query
  with dl as (
    select l.bill_id as bid, l.deposit_bill_id as link, l.amount as amt
      from bill_lines l join bills b on b.id = l.bill_id join bill_kinds k on k.id = l.kind_id
     where k.key = 'deposit' and b.voided_at is null and l.amount is not null and b.shelter_id = current_shelter_id()
  ),
  held as (
    select d.bid, sum(d.amt) as deposit from dl d where d.link is null and d.amt > 0 group by d.bid
  ),
  totals as (
    select h.bid, h.deposit,
           h.deposit - (select coalesce(sum(x.amt), 0) from dl x where x.bid = h.bid or x.link = h.bid) as settled,
           (select coalesce(sum(x.amt), 0) from dl x where x.bid = h.bid or x.link = h.bid) as balance
      from held h
  )
  select t.bid, s.name, b.bill_date, b.bill_period::text,
         (select a.drive_file_id from attachments a where a.owner_type = 'bill' and a.owner_id = t.bid and a.purpose = 'bill'
           order by a.uploaded_at, a.id limit 1),
         t.deposit, t.settled, t.balance,
         coalesce((select jsonb_agg(jsonb_build_object('bill_id', n.id, 'date', n.bill_date, 'amount', -x.amt) order by n.bill_date)
                     from dl x join bills n on n.id = x.bid where x.link = t.bid), '[]'::jsonb)
    from totals t join bills b on b.id = t.bid left join suppliers s on s.id = b.supplier_id
   where t.balance <> 0
   order by b.bill_date asc nulls last, t.bid;
end
$$;

revoke all on function public.open_deposits() from public, anon;
grant execute on function public.open_deposits() to authenticated, service_role;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.open_deposits() owner to rls_definer;
  end if;
end
$$;
