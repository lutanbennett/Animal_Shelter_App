-- consumer: src/lib/clinics/visit-cost.ts, src/lib/bills/form-options.ts
-- #bdsln step 6: vet costs are bill lines. docs/decisions/2026-12-13-bill-vet.md.
--   clinic_visit_costs()   what each visit cost, from standing bill lines, else the old typed figure. Asks medical.visits, not bills.
--   bill_visit_picker()    the visits a treatment line may name. Asks bills.all.
--   expense_report         a billed visit's old typed cost is no longer counted beside its line.
--   clinic_visits.cost     a login can no longer type a new figure. Clearing one stays possible.
-- String literals carry no semicolon and no double dash (check-migration-grants.mjs). Re-runnable.

create or replace function public.clinic_visit_costs(p_visits uuid[])
  returns table (visit_id uuid, cost numeric)
  language sql stable security definer set search_path = public
as $$
  select v.id, coalesce(l.total, v.cost)
    from clinic_visits v
    cross join lateral (
      select sum(bl.amount) as total from bill_lines bl join bills b on b.id = bl.bill_id
       where bl.clinic_visit_id = v.id and bl.amount is not null and b.voided_at is null
    ) l
   where (select has_permission('medical.visits', 'read')) and v.shelter_id = current_shelter_id() and v.id = any (p_visits)
$$;

create or replace function public.bill_visit_picker()
  returns table (id uuid, resident_id uuid, appointment_date timestamptz, clinic_name text, clinic_name_th text)
  language sql stable security definer set search_path = public
as $$
  select v.id, v.resident_id, v.appointment_date, c.name, c.name_th
    from clinic_visits v left join clinics c on c.id = v.clinic_id
   where (select has_permission('bills.all')) and v.shelter_id = current_shelter_id()
     and v.archived_at is null and v.status <> 'cancelled'
   order by v.appointment_date desc, v.id
$$;

revoke all on function public.clinic_visit_costs(uuid[]) from public, anon;
grant execute on function public.clinic_visit_costs(uuid[]) to authenticated, service_role;
revoke all on function public.bill_visit_picker() from public, anon;
grant execute on function public.bill_visit_picker() to authenticated, service_role;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.clinic_visit_costs(uuid[]) owner to rls_definer;
    alter function public.bill_visit_picker() owner to rls_definer;
  end if;
end $$;

-- Deleting a visit keeps the money, as deleting a job does (0532).
alter table public.bill_lines drop constraint if exists bill_lines_clinic_visit_id_fkey;
alter table public.bill_lines add constraint bill_lines_clinic_visit_id_fkey
  foreign key (clinic_visit_id) references public.clinic_visits (id) on delete set null;

-- Invoker on purpose: current_user is authenticated only for a login's own write, not inside a definer function.
create or replace function public.clinic_visits_no_typed_cost()
  returns trigger language plpgsql set search_path = public
as $$
begin
  if current_user = 'authenticated' and new.cost is not null and (tg_op = 'INSERT' or new.cost is distinct from old.cost) then
    raise exception 'clinic_visit.cost_is_billed' using errcode = '42501';
  end if;
  return new;
end;
$$;
drop trigger if exists clinic_visits_no_typed_cost on public.clinic_visits;
create trigger clinic_visits_no_typed_cost before insert or update of cost on public.clinic_visits
  for each row execute function public.clinic_visits_no_typed_cost();

-- 0526's body, with the one exclusion on the clinic_visit arm.
create or replace function public.expense_report(p_from date, p_to date)
  returns table (
    source text, row_id uuid, bill_date date, kind_id uuid, kind_label text, parent_label text, amount numeric,
    covers_month date, note text, receipt_file_id text, receipt_count integer
  )
  language plpgsql stable security definer set search_path = public
as $$
begin
  if not coalesce((select has_permission('reports.expenses', 'read')), false) then
    raise exception 'reports.expenses is needed to read the expense report' using errcode = '42501';
  end if;

  return query
  with rows as (
    select 'utility_bill'::text as src, u.id as rid, u.bill_date as d, u.kind_id as k, u.amount as amt, u.covers_month as cm, u.note as nt
      from utility_bills u where u.voided_at is null
    union all
    select 'general_bill', g.id, g.bill_date, g.kind_id, g.amount, null::date, g.note
      from general_bills g where g.voided_at is null
    union all
    select 'bill', l.id, b.bill_date, l.kind_id, l.amount, l.covers_month, coalesce(l.description, b.note)
      from bill_lines l join bills b on b.id = l.bill_id
     where b.voided_at is null
    union all
    select 'maintenance_bill', m.id, m.bill_date, (select bk.id from bill_kinds bk where bk.key = 'maintenance'), m.amount, null::date, m.note
      from maintenance_bills m
    union all
    select 'stock_delivery', s.id, coalesce(s.bill_date, (s.received_at at time zone 'Asia/Bangkok')::date), s.kind_id, s.amount, null::date, s.note
      from stock_deliveries s
    union all
    select 'stock_receipt', r.id, (r.received_at at time zone 'Asia/Bangkok')::date,
           (select bk.id from bill_kinds bk where bk.key = case r.item_kind when 'medication' then 'medicine' else 'food' end),
           r.cost, null::date, r.note
      from stock_receipts r
     where r.delivery_id is null and r.cost is not null
    union all
    select 'clinic_visit', v.id, (v.appointment_date at time zone 'Asia/Bangkok')::date, null::uuid, v.cost, null::date, null::text
      from clinic_visits v
     where v.archived_at is null and v.status <> 'cancelled' and v.cost is not null
       -- #bdsln step 6: once a standing priced bill line names the visit, the line is the money and the typed cost is not.
       and not exists (select 1 from bill_lines bl join bills bb on bb.id = bl.bill_id
                        where bl.clinic_visit_id = v.id and bl.amount is not null and bb.voided_at is null)
  )
  select x.src, x.rid, x.d, x.k, bk.label, pk.label, x.amt, x.cm, x.nt,
         case when x.src = 'clinic_visit' then null::text
              else (select a.drive_file_id from attachments a where a.owner_type::text = x.src and a.owner_id = coalesce((select bl.bill_id from bill_lines bl where x.src = 'bill' and bl.id = x.rid), x.rid) order by a.uploaded_at limit 1) end,
         case when x.src = 'clinic_visit' then 0
              else (select count(*)::int from attachments a where a.owner_type::text = x.src and a.owner_id = coalesce((select bl.bill_id from bill_lines bl where x.src = 'bill' and bl.id = x.rid), x.rid)) end
    from rows x
    left join bill_kinds bk on bk.id = x.k
    left join bill_kinds pk on pk.id = bk.parent_id
   where x.amt is not null
     and (x.k is not null or x.src = 'clinic_visit')
     and x.d >= p_from and x.d <= p_to
   order by x.d desc, x.rid;
end;
$$;

notify pgrst, 'reload schema';
