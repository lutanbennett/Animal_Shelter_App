-- consumer: src/app/maintenance/bills-actions.ts, src/lib/maintenance/bills.ts, src/app/management/expenses/page.tsx, src/lib/bills/photos.ts
-- #bphfl t8 + t4. A receipt belongs to the BILL (Lutan, 2026-12-14: "if the bill must be voided then the whole transaction
-- (including receipt) must be done fresh"). Nothing is ever deleted (t3). Three things, one file, re-runnable:
--   1. maintenance_bills (the old job bills, from before the one bill path) become voidable like every other bill: voided_at,
--      voided_by, void_reason, and void_maintenance_bill() to set them (the table's UPDATE is revoked since 0532, so the one door is a
--      function that asks the same activity the delete policy asked, maintenance.bills). expense_report and maintenance_job_cost leave
--      a voided row out. Its photos stay on it, owned by it, and simply stop being shown.
--   2. The visit's own bill-purpose attachment rows are RETIRED INTO THE BILL: each live bill whose lines name the visit gets its own
--      attachment row at the same Drive file (unless it already has one), then the visit's row takes the purpose 'retired_bill'.
--      The row is not deleted and no file moves; every reader that asks for purpose 'bill' stops seeing it. A visit-owned row on a
--      visit that no live bill names is LEFT AS IT IS (it is the only pointer to that paper, and a doctor's only route to it).
--   3. A void takes its receipt with it by ownership: the pages are the bill's, so a voided bill's pages are hidden with it.
-- No card, role or policy is changed.

alter table public.maintenance_bills add column if not exists voided_at timestamptz;
alter table public.maintenance_bills add column if not exists voided_by uuid;
alter table public.maintenance_bills add column if not exists void_reason text;

create or replace function public.void_maintenance_bill(p_job uuid, p_bill uuid, p_reason text)
  returns boolean
  language plpgsql security definer set search_path = public
as $$
declare
  v_n integer;
begin
  if not coalesce((select has_permission('maintenance.bills')), false) then
    raise exception 'maintenance.bills is needed to void a job bill' using errcode = '42501';
  end if;
  update maintenance_bills
     set voided_at = now(), voided_by = auth.uid(), void_reason = nullif(btrim(coalesce(p_reason, '')), '')
   where id = p_bill and maintenance_id = p_job and voided_at is null and shelter_id = current_shelter_id();
  get diagnostics v_n = row_count;
  return v_n > 0;
end;
$$;
revoke all on function public.void_maintenance_bill(uuid, uuid, text) from public, anon;
grant execute on function public.void_maintenance_bill(uuid, uuid, text) to authenticated, service_role;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.void_maintenance_bill(uuid, uuid, text) owner to rls_definer;
  end if;
end $$;

create or replace view public.maintenance_job_cost
  with (security_invoker = true) as
select m.id as maintenance_id,
       (o.n + l.n) as bill_count,
       (o.total + l.total) as bills_total,
       m.actual_cost as typed_actual_cost,
       case when o.n + l.n > 0 then o.total + l.total else m.actual_cost end as actual_cost,
       (o.n + l.n > 0) as from_bills
  from public.maintenance m
  cross join lateral (
    select count(*)::int as n, coalesce(sum(mb.amount), 0) as total
      from public.maintenance_bills mb
     where mb.maintenance_id = m.id and mb.voided_at is null
  ) o
  cross join lateral (
    select count(distinct bl.bill_id)::int as n, coalesce(sum(bl.amount), 0) as total
      from public.bill_lines bl join public.bills b on b.id = bl.bill_id
     where bl.maintenance_id = m.id and b.voided_at is null and bl.amount is not null
  ) l;
revoke all on public.maintenance_job_cost from anon, authenticated, service_role;
grant select on public.maintenance_job_cost to authenticated;
grant all on public.maintenance_job_cost to service_role;

-- expense_report: 0542's text, with the one change that an old job bill that is voided is left out.
drop function if exists public.expense_report(date, date);

create or replace function public.expense_report(p_from date, p_to date)
  returns table (
    source text, row_id uuid, bill_date date, kind_id uuid, kind_label text, parent_label text, amount numeric,
    covers_month date, note text, receipt_file_id text, receipt_count integer,
    bill_id uuid, supplier_id uuid, supplier_name text, vat_amount numeric, payment_slip_count integer
  )
  language plpgsql stable security definer set search_path = public
as $$
begin
  if not coalesce((select has_permission('reports.expenses', 'read')), false) then
    raise exception 'reports.expenses is needed to read the expense report' using errcode = '42501';
  end if;

  return query
  with rows as (
    select 'utility_bill'::text as src, u.id as rid, u.bill_date as d, u.kind_id as k, u.amount as amt, u.covers_month as cm, u.note as nt, u.id as bid, null::uuid as sid, u.vat_amount as vat
      from utility_bills u where u.voided_at is null
    union all
    select 'general_bill', g.id, g.bill_date, g.kind_id, g.amount, null::date, g.note, g.id, null::uuid, g.vat_amount
      from general_bills g where g.voided_at is null
    union all
    select 'bill', l.id, b.bill_date, l.kind_id, l.amount, l.covers_month, coalesce(l.description, b.note), b.id, b.supplier_id,
           coalesce(l.vat_amount, case when (select count(*) from bill_lines n where n.bill_id = b.id) = 1 then b.vat_amount end)
      from bill_lines l join bills b on b.id = l.bill_id
     where b.voided_at is null
    union all
    select 'maintenance_bill', m.id, m.bill_date, (select bk.id from bill_kinds bk where bk.key = 'maintenance'), m.amount, null::date, m.note, m.id, null::uuid, null::numeric
      from maintenance_bills m where m.voided_at is null
    union all
    select 'stock_delivery', s.id, coalesce(s.bill_date, (s.received_at at time zone 'Asia/Bangkok')::date), s.kind_id, s.amount, null::date, s.note, s.id, s.supplier_id, null::numeric
      from stock_deliveries s
    union all
    select 'stock_receipt', r.id, (r.received_at at time zone 'Asia/Bangkok')::date,
           (select bk.id from bill_kinds bk where bk.key = case r.item_kind when 'medication' then 'medicine' else 'food' end),
           r.cost, null::date, r.note, r.id, r.supplier_id, null::numeric
      from stock_receipts r
     where r.delivery_id is null and r.cost is not null
    union all
    select 'clinic_visit', v.id, (v.appointment_date at time zone 'Asia/Bangkok')::date, null::uuid, v.cost, null::date, null::text, v.id, null::uuid, null::numeric
      from clinic_visits v
     where v.archived_at is null and v.status <> 'cancelled' and v.cost is not null
       -- #bdsln step 6: once a standing priced bill line names the visit, the line is the money and the typed cost is not.
       and not exists (select 1 from bill_lines bl join bills bb on bb.id = bl.bill_id
                        where bl.clinic_visit_id = v.id and bl.amount is not null and bb.voided_at is null)
  ),
  own as (
    -- Every receipt filed on a bill-shaped record, read once. Compared as the enum, so the owner index can serve it.
    select a.owner_type::text as ot, a.owner_id as oid, count(*) filter (where a.purpose = 'bill')::int as n,
           count(*) filter (where a.purpose = 'payment_slip')::int as slips,
           (array_agg(a.drive_file_id order by a.uploaded_at, a.id) filter (where a.purpose = 'bill'))[1] as fid
      from attachments a
     where a.owner_type in ('utility_bill', 'general_bill', 'bill', 'maintenance_bill', 'stock_delivery', 'stock_receipt')
     group by a.owner_type, a.owner_id
  ),
  visit_invoice as (
    -- #bphfl t1: the invoices on the clinic visits a bill's lines name, each counted once however many lines name it.
    select vi.bill_id as bid, count(*)::int as n, (array_agg(vi.drive_file_id order by vi.uploaded_at, vi.aid))[1] as fid
      from (select distinct bl.bill_id, a.id as aid, a.drive_file_id, a.uploaded_at
              from bill_lines bl
              join attachments a on a.owner_type = 'clinic_visit' and a.owner_id = bl.clinic_visit_id and a.purpose = 'bill'
             where bl.clinic_visit_id is not null) vi
     group by vi.bill_id
  )
  select x.src, x.rid, x.d, x.k, bk.label, pk.label, x.amt, x.cm, x.nt,
         case when x.src = 'clinic_visit' then null::text
              else coalesce(o.fid, case when x.src = 'bill' then v.fid end) end,
         case when x.src = 'clinic_visit' then 0
              else coalesce(o.n, case when x.src = 'bill' then v.n end, 0) end,
         x.bid, x.sid, sp.name, x.vat, coalesce(o.slips, 0)
    from rows x
    left join own o on o.ot = x.src and o.oid = x.bid
    left join visit_invoice v on x.src = 'bill' and v.bid = x.bid
    left join bill_kinds bk on bk.id = x.k
    left join bill_kinds pk on pk.id = bk.parent_id
    left join suppliers sp on sp.id = x.sid
   where x.amt is not null
     and (x.k is not null or x.src = 'clinic_visit')
     and x.d >= p_from and x.d <= p_to
   order by x.d desc, x.rid;
end;
$$;

revoke all on function public.expense_report(date, date) from public, anon;
grant execute on function public.expense_report(date, date) to authenticated, service_role;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.expense_report(date, date) owner to rls_definer;
  end if;
end $$;

notify pgrst, 'reload schema';

-- t4: retire the visit-owned bill copies into the bills that name the visit. The audit trigger on attachments stamps the shelter from
-- the request's header (0402), which a migration has none of, so each row's own shelter is set for its statement (as 0520 does).
alter table public.attachments drop constraint if exists attachments_report_on_visit_only;
alter table public.attachments add constraint attachments_report_on_visit_only check (
  purpose = 'bill' or purpose = 'retired_bill' or (purpose = 'report' and owner_type = 'clinic_visit') or (purpose = 'payment_slip' and owner_type = 'bill'));
alter table public.attachments drop constraint if exists attachments_purpose_check;
alter table public.attachments add constraint attachments_purpose_check check (purpose in ('bill', 'report', 'payment_slip', 'retired_bill'));

do $$
declare
  r record;
  b record;
  v_moved integer := 0;
begin
  for r in
    select a.* from attachments a
     where a.owner_type = 'clinic_visit' and a.purpose = 'bill'
       and exists (select 1 from bill_lines bl join bills bb on bb.id = bl.bill_id
                    where bl.clinic_visit_id = a.owner_id and bb.voided_at is null)
  loop
    perform set_config('request.headers', json_build_object('x-shelter-id', r.shelter_id::text)::text, true);
    for b in
      select distinct bb.id from bill_lines bl join bills bb on bb.id = bl.bill_id
       where bl.clinic_visit_id = r.owner_id and bb.voided_at is null
         and not exists (select 1 from attachments t where t.owner_type = 'bill' and t.owner_id = bb.id
                          and t.purpose = 'bill' and t.drive_file_id = r.drive_file_id)
    loop
      insert into attachments (owner_type, owner_id, sub_folder, drive_file_id, file_name, uploaded_at, uploaded_by, date_taken, purpose, media_kind, shelter_id)
      values ('bill', b.id, r.sub_folder, r.drive_file_id, r.file_name, r.uploaded_at, r.uploaded_by, r.date_taken, 'bill', r.media_kind, r.shelter_id);
    end loop;
    update attachments set purpose = 'retired_bill' where id = r.id;
    v_moved := v_moved + 1;
  end loop;
  perform set_config('request.headers', '', true);
  raise notice 'retired % visit-owned bill rows into their bills', v_moved;
end $$;

notify pgrst, 'reload schema';
