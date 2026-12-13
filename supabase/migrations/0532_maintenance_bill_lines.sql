-- consumer: src/lib/maintenance/bills.ts, src/app/api/bills/new/route.ts, src/app/bills/page.tsx
-- #bdsln step 5: a maintenance job's bill is a bill line carrying maintenance_id. docs/decisions/2026-12-13-bill-maintenance.md.
--   bills_inbox.maintenance_id   a waiting card keeps the job it was recorded on.
--   bill_lines.maintenance_id    the job link is optional, so deleting a job now clears it and keeps the money.
--   maintenance_job_cost         old maintenance_bills rows PLUS non-voided bill lines. No row is moved or copied.
--   maintenance_bills            no new rows and no edits: read, and delete for a wrong one.
-- Re-runnable.

alter table public.bills_inbox add column if not exists maintenance_id uuid references public.maintenance (id) on delete set null;
comment on column public.bills_inbox.maintenance_id is 'The maintenance job the receipt was recorded on. Carried onto the bill line at review.';

create or replace function public.bills_inbox_job_in_shelter()
  returns trigger language plpgsql set search_path = public
as $$
begin
  if new.maintenance_id is not null and not exists (select 1 from maintenance m where m.id = new.maintenance_id and m.shelter_id = new.shelter_id) then
    raise exception 'bill.line_subject_unknown';
  end if;
  return new;
end;
$$;
drop trigger if exists bills_inbox_job_in_shelter on public.bills_inbox;
create trigger bills_inbox_job_in_shelter before insert or update of maintenance_id on public.bills_inbox
  for each row execute function public.bills_inbox_job_in_shelter();

alter table public.bill_lines drop constraint if exists bill_lines_maintenance_id_fkey;
alter table public.bill_lines add constraint bill_lines_maintenance_id_fkey
  foreign key (maintenance_id) references public.maintenance (id) on delete set null;

-- A Bills card holder sees every bill, the old job bills included, or a job's total would be short for them.
drop policy if exists maintenance_bills_select_all_bills on public.maintenance_bills;
create policy maintenance_bills_select_all_bills on public.maintenance_bills for select to authenticated
  using ((select has_permission('bills.all')));
revoke insert, update on public.maintenance_bills from authenticated;

-- security_invoker: bills and lines are read only with bills.all, so anyone else gets the typed number.
-- A line with no price does not replace the typed cost. A free one (0) does.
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
     where mb.maintenance_id = m.id
  ) o
  cross join lateral (
    select count(distinct bl.bill_id)::int as n, coalesce(sum(bl.amount), 0) as total
      from public.bill_lines bl join public.bills b on b.id = bl.bill_id
     where bl.maintenance_id = m.id and b.voided_at is null and bl.amount is not null
  ) l;

revoke all on public.maintenance_job_cost from anon, authenticated, service_role;
grant select on public.maintenance_job_cost to authenticated;
grant all on public.maintenance_job_cost to service_role;

notify pgrst, 'reload schema';
