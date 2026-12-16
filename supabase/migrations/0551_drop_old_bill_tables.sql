-- consumer: src/app/management/expenses/page.tsx, src/lib/maintenance/bills.ts, src/lib/permissions/cards.ts
-- #bdsln step 9 (t11, t10). One bill path: drop general_bills, utility_bills and maintenance_bills, retire the activities
-- bills.general, bills.utilities and maintenance.bills (bills.all replaces each; both cards that granted them already grant
-- it), and move every reader onto bills and bill_lines. A Correct bills holder now reads a job bill's photos, because the
-- photos are owned by a bill and that asks bills.all (t10).
-- IT REFUSES TO RUN while an old table holds a live row with no counterpart in bills/bill_lines (count first:
-- node scripts/count-old-bill-rows.mjs --env <env>). Rows a person voided are not counted. Re-runnable.

-- 1. THE GUARD, then keep what hangs off a matched old row: its photos move to the bill, its meter reading to the line.
-- Same matching rule as scripts/count-old-bill-rows.mjs: nth old row of a (shelter, date, amount) needs an nth bill.
do $$
declare
  v_lost integer;
begin
  if to_regclass('public.general_bills') is null then
    return;
  end if;

  create temp table old_bill_match on commit drop as
  with old as (
    select 'general_bill' as t, id, shelter_id, coalesce(bill_date, bill_period) as d, amount, null::uuid as job
      from general_bills where voided_at is null
    union all
    select 'utility_bill', id, shelter_id, coalesce(bill_date, bill_period, covers_month), amount, null::uuid
      from utility_bills where voided_at is null
    union all
    select 'maintenance_bill', id, shelter_id, null::date, amount, maintenance_id
      from maintenance_bills where voided_at is null
  ),
  ranked as (
    select *, row_number() over (partition by shelter_id, job, d, amount order by id) as rn from old
  ),
  have as (
    select shelter_id, null::uuid as job, coalesce(bill_date, bill_period) as d, amount, id as bill_id, null::uuid as line_id,
           row_number() over (partition by shelter_id, coalesce(bill_date, bill_period), amount order by id) as rn
      from bills where voided_at is null
    union all
    select b.shelter_id, l.maintenance_id, null::date, l.amount, b.id, l.id,
           row_number() over (partition by b.shelter_id, l.maintenance_id, l.amount order by l.id)
      from bill_lines l join bills b on b.id = l.bill_id where b.voided_at is null and l.maintenance_id is not null
  )
  select r.t, r.id, h.bill_id, h.line_id
    from ranked r
    left join have h on h.shelter_id = r.shelter_id and h.job is not distinct from r.job and h.d is not distinct from r.d
                    and h.amount = r.amount and h.rn = r.rn;

  select count(*) into v_lost from old_bill_match where bill_id is null;
  if v_lost > 0 then
    raise exception '% row(s) in the old bill tables have no counterpart in bills, so dropping them would lose money records. Run: node scripts/count-old-bill-rows.mjs --env <env>', v_lost;
  end if;

  -- A second copy of a page the bill already has stays where it is; attachments rows are never deleted.
  update attachments a set owner_type = 'bill', owner_id = m.bill_id
    from old_bill_match m
   where a.owner_type::text = m.t and a.owner_id = m.id
     and not exists (select 1 from attachments x where x.owner_type = 'bill' and x.owner_id = m.bill_id
                      and x.drive_file_id = a.drive_file_id);

  update meter_readings r
     set bill_line_id = (select l.id from bill_lines l where l.bill_id = m.bill_id and l.account_id = r.account_id order by l.id limit 1)
    from old_bill_match m
   where m.t = 'utility_bill' and r.utility_bill_id = m.id and r.bill_line_id is null;
end $$;

-- 2. Readers: functions and the job-cost view, now on bills and bill_lines only.
CREATE OR REPLACE FUNCTION public.bill_owner_can(p_owner_type attachment_owner_type, p_write boolean)
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$
  select case p_owner_type::text
    when 'clinic_visit' then coalesce((select has_permission('medical.visits', case when p_write then 'edit' else 'read' end)), false)
    when 'stock_receipt' then coalesce((select has_permission('stock.delivery')), false)
      or (not p_write and coalesce((select has_permission('reports.expenses', 'read')), false))
    when 'stock_delivery' then coalesce((select has_permission('stock.delivery')), false)
      or (not p_write and coalesce((select has_permission('reports.expenses', 'read')), false))
    when 'bill_inbox' then coalesce((select can_use_bills_inbox()), false) or coalesce((select has_permission('stock.delivery')), false)
    when 'bill' then coalesce((select has_permission('bills.all')), false)
      or (not p_write and coalesce((select has_permission('reports.expenses', 'read')), false))
    else false
  end;
$function$;

CREATE OR REPLACE FUNCTION public.can_see_bill_catalogue()
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$
  select coalesce((select has_permission('bills.all')), false)
      or coalesce((select has_permission('stock.delivery')), false)
      or coalesce((select has_permission('medical.visits')), false)
      or coalesce((select has_permission('bills.sites')), false);
$function$;

CREATE OR REPLACE FUNCTION public.meter_reading_matches_bill()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare
  v_account uuid;
begin
  if new.bill_line_id is not null then
    select account_id into v_account from bill_lines where id = new.bill_line_id;
    if v_account is distinct from new.account_id then
      raise exception 'This reading is for a different account than the bill it is attached to.';
    end if;
  end if;
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.record_attachment(p_owner_type attachment_owner_type, p_owner_id uuid, p_drive_file_id text, p_file_name text DEFAULT NULL::text, p_sub_folder text DEFAULT NULL::text, p_date_taken date DEFAULT NULL::date, p_adoption_update_id uuid DEFAULT NULL::uuid, p_purpose text DEFAULT 'bill'::text, p_media_kind text DEFAULT 'photo'::text)
 RETURNS TABLE(attachment attachments, is_profile boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_attachment attachments;
  v_is_profile boolean := false;
  v_allowed boolean;
  v_medical boolean := lower(btrim(coalesce(p_sub_folder, ''), E' \t\r\n\f\v')) = 'medical';
  v_is_picture boolean;
  v_illustrates boolean := false;
begin
  if p_purpose is null or p_purpose not in ('bill', 'report', 'payment_slip') or (p_purpose = 'report' and p_owner_type <> 'clinic_visit') or (p_purpose = 'payment_slip' and p_owner_type::text <> 'bill') then
    raise exception 'attachment.purpose_invalid';
  end if;

  if p_media_kind is null or p_media_kind not in ('photo', 'video') then
    raise exception 'attachment.media_kind_invalid';
  end if;
  v_is_picture := p_media_kind = 'photo' and coalesce(p_file_name, '') !~* '[.](mp4|mov|m4v|webm|mkv|avi|3gp|mpg|mpeg|wmv)[[:space:]]*$';

  if p_owner_type::text = 'resident' and p_adoption_update_id is not null then
    v_illustrates := coalesce((select has_permission('resident.adoption_news')), false)
      and exists (
        select 1 from adoption_updates u
         where u.id = p_adoption_update_id
           and u.resident_id = p_owner_id
           and lower(btrim(coalesce(p_sub_folder, ''))) = to_char(u.received_on, 'YYYYMMDD')
      );
  end if;

  v_allowed := case p_owner_type::text
    when 'resident' then v_illustrates
                      or coalesce((select has_permission('photos.resident_add')), false)
                      or coalesce((select has_permission('photos.shelter_add')), false)
    when 'blood_test' then coalesce((select has_permission('medical.blood_tests')), false)
    when 'procedure' then coalesce((select has_permission('medical.procedures')), false)
    when 'maintenance' then coalesce((select has_permission('maintenance.photos')), false)
    when 'project' then coalesce((select has_permission('projects.photos')), false)
    when 'event' then coalesce((select has_permission('events.run')), false)
    when 'clinic_visit' then coalesce((select bill_owner_can(p_owner_type, true)), false)
    when 'stock_receipt' then coalesce((select bill_owner_can(p_owner_type, true)), false)
    when 'stock_delivery' then coalesce((select bill_owner_can(p_owner_type, true)), false)
    when 'bill_inbox' then coalesce((select bill_owner_can(p_owner_type, true)), false)
    when 'bill' then coalesce((select bill_owner_can(p_owner_type, true)), false)
    else false
  end;

  if not v_allowed then
    raise exception 'attachment.add_not_allowed';
  end if;

  if p_owner_type::text = 'event' and not exists (select 1 from fundraising_events e where e.id = p_owner_id) then
    raise exception 'attachment.event_not_found';
  end if;

  if p_owner_type::text = 'resident' and v_medical
     and not coalesce((select has_permission('photos.medical_add')), false) then
    raise exception 'attachment.medical_folder_not_allowed';
  end if;

  if p_owner_type::text = 'resident'
     and not v_medical
     and not v_illustrates
     and not (select can_publish_resident_photos())
     and not (
       p_adoption_update_id is null
       and lower(btrim(coalesce(p_sub_folder, ''))) = 'shelter'
       and coalesce((select has_permission('photos.shelter_add')), false)
     ) then
    raise exception 'attachment.shelter_folder_only';
  end if;

  if p_adoption_update_id is not null and not exists (
    select 1 from adoption_updates u
     where u.id = p_adoption_update_id
       and p_owner_type::text = 'resident'
       and u.resident_id = p_owner_id
  ) then
    raise exception 'attachment.update_not_this_residents';
  end if;

  insert into attachments (owner_type, owner_id, sub_folder, drive_file_id, file_name, date_taken, uploaded_by, adoption_update_id, purpose, media_kind)
  values (p_owner_type, p_owner_id, p_sub_folder, p_drive_file_id, p_file_name, p_date_taken, auth.uid(), p_adoption_update_id, p_purpose, p_media_kind)
  returning * into v_attachment;

  if p_owner_type::text = 'resident' and v_attachment.approved_at is not null and not v_medical and v_is_picture then
    update residents
    set profile_photo_drive_file_id = p_drive_file_id
    where id = p_owner_id
      and profile_photo_drive_file_id is null;

    if found then
      v_is_profile := true;
    end if;
  end if;

  return query select v_attachment, v_is_profile;
end;
$function$;

CREATE OR REPLACE FUNCTION public.expense_report(p_from date, p_to date)
 RETURNS TABLE(source text, row_id uuid, bill_date date, kind_id uuid, kind_label text, parent_label text, amount numeric, covers_month date, note text, receipt_file_id text, receipt_count integer, bill_id uuid, supplier_id uuid, supplier_name text, vat_amount numeric, payment_slip_count integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not coalesce((select has_permission('reports.expenses', 'read')), false) then
    raise exception 'reports.expenses is needed to read the expense report' using errcode = '42501';
  end if;

  return query
  with rows as (
    select 'bill'::text as src, l.id as rid, b.bill_date as d, l.kind_id as k, l.amount as amt, l.covers_month as cm, coalesce(l.description, b.note) as nt, b.id as bid, b.supplier_id as sid,
           coalesce(l.vat_amount, case when (select count(*) from bill_lines n where n.bill_id = b.id) = 1 then b.vat_amount end) as vat
      from bill_lines l join bills b on b.id = l.bill_id
     where b.voided_at is null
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
     where a.owner_type in ('bill', 'stock_delivery', 'stock_receipt')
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
$function$;

CREATE OR REPLACE FUNCTION public.expense_month_only(p_from date, p_to date)
 RETURNS TABLE(bill_month date, kind_id uuid, kind_label text, parent_label text, bills integer, total numeric, row_id uuid, bill_id uuid, supplier_id uuid, supplier_name text, vat_amount numeric, note text, payment_slip_count integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not coalesce((select has_permission('reports.expenses', 'read')), false) then
    raise exception 'reports.expenses is needed to read the expense report' using errcode = '42501';
  end if;
  return query
  select r.bp, r.k, bk.label, pk.label, 1, r.amt, r.rid, r.bid, r.sid, sp.name, r.vat, r.nt,
         (select count(*)::int from attachments a where a.owner_type = 'bill' and a.owner_id = r.bid and a.purpose = 'payment_slip')
    from (
      select l.id as rid, b.id as bid, b.bill_period as bp, l.amount as amt, l.kind_id as k, b.supplier_id as sid,
             coalesce(l.vat_amount, case when (select count(*) from bill_lines n where n.bill_id = b.id) = 1 then b.vat_amount end) as vat,
             coalesce(l.description, b.note) as nt
        from bill_lines l join bills b on b.id = l.bill_id
       where b.bill_date is null and b.date_precision = 'month' and b.voided_at is null
    ) r
    left join bill_kinds bk on bk.id = r.k
    left join bill_kinds pk on pk.id = bk.parent_id
    left join suppliers sp on sp.id = r.sid
   where r.amt is not null and r.k is not null and r.bp >= p_from and r.bp <= p_to
   order by r.bp desc, bk.label, r.rid;
end;
$function$;

CREATE OR REPLACE FUNCTION public.expense_less_precise(p_from date, p_to date)
 RETURNS TABLE(date_precision text, bills integer, total numeric)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not coalesce((select has_permission('reports.expenses', 'read')), false) then
    raise exception 'reports.expenses is needed to read the expense report' using errcode = '42501';
  end if;
  return query
  select r.p, count(distinct r.id)::int, coalesce(sum(r.amt), 0)
    from (
      select b.id as id, b.date_precision as p, b.bill_period as bp, l.amount as amt, l.kind_id as k from bill_lines l join bills b on b.id = l.bill_id where b.bill_date is null and b.voided_at is null
    ) r
   where r.amt is not null and r.k is not null
     and (r.p = 'none' or (r.bp >= p_from and r.bp <= p_to))
   group by r.p order by r.p;
end;
$function$;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.expense_report(date, date) owner to rls_definer;
    alter function public.expense_month_only(date, date) owner to rls_definer;
    alter function public.expense_less_precise(date, date) owner to rls_definer;
    alter function public.record_attachment(attachment_owner_type, uuid, text, text, text, date, uuid, text, text) owner to rls_definer;
  end if;
end $$;

create or replace view public.maintenance_job_cost
  with (security_invoker = true) as
select m.id as maintenance_id,
       l.n as bill_count,
       l.total as bills_total,
       m.actual_cost as typed_actual_cost,
       case when l.n > 0 then l.total else m.actual_cost end as actual_cost,
       l.n > 0 as from_bills
  from maintenance m
 cross join lateral (
   select count(distinct bl.bill_id)::int as n, coalesce(sum(bl.amount), 0)::numeric as total
     from bill_lines bl join bills b on b.id = bl.bill_id
    where bl.maintenance_id = m.id and b.voided_at is null and bl.amount is not null) l;
revoke all on public.maintenance_job_cost from anon, authenticated, service_role;
grant select on public.maintenance_job_cost to authenticated;
grant all on public.maintenance_job_cost to service_role;

-- 3. Policies that asked a retired activity ask bills.all.
drop policy if exists bill_accounts_select_perm on public.bill_accounts;
create policy bill_accounts_select_perm on public.bill_accounts for select to authenticated
  using (((SELECT has_permission('stock.delivery'))
      or (SELECT has_permission('medical.visits'))
      or (SELECT has_permission('bills.all'))
      or (SELECT has_permission('bills.sites'))));

drop policy if exists bill_kinds_select_perm on public.bill_kinds;
create policy bill_kinds_select_perm on public.bill_kinds for select to authenticated
  using (((SELECT has_permission('stock.delivery'))
      or (SELECT has_permission('medical.visits'))
      or (SELECT has_permission('bills.all'))
      or (SELECT has_permission('bills.sites'))
      or (SELECT has_permission('suppliers.directory', 'read'))));

drop policy if exists document_uploads_insert on public.document_uploads;
create policy document_uploads_insert on public.document_uploads for insert to authenticated
  with check (((uploaded_by = auth.uid()) AND ( SELECT
        CASE document_uploads.chosen_type
            WHEN 'general_bill' THEN (has_permission('bills.record') OR has_permission('bills.all'))
            WHEN 'utility_bill' THEN has_permission('bills.all')
            WHEN 'maintenance_bill' THEN has_permission('bills.all')
            WHEN 'stock_receipt' THEN has_permission('stock.delivery')
            WHEN 'blood_work' THEN has_permission('medical.blood_tests')
            WHEN 'clinic_visit_report' THEN has_permission('medical.visits', 'edit')
            WHEN 'resident_photo' THEN has_permission('photos.resident_add')
            WHEN 'shelter_photo' THEN has_permission('photos.shelter_add')
            ELSE false
        END)));

drop policy if exists document_uploads_select on public.document_uploads;
create policy document_uploads_select on public.document_uploads for select to authenticated
  using (( SELECT
        CASE document_uploads.chosen_type
            WHEN 'general_bill' THEN (has_permission('bills.record') OR has_permission('bills.all'))
            WHEN 'utility_bill' THEN has_permission('bills.all')
            WHEN 'maintenance_bill' THEN has_permission('bills.all')
            WHEN 'stock_receipt' THEN has_permission('stock.delivery')
            WHEN 'blood_work' THEN has_permission('medical.blood_tests')
            WHEN 'clinic_visit_report' THEN has_permission('medical.visits', 'read')
            WHEN 'resident_photo' THEN has_permission('photos.resident_add')
            WHEN 'shelter_photo' THEN has_permission('photos.shelter_add')
            ELSE false
        END));

drop policy if exists document_uploads_update on public.document_uploads;
create policy document_uploads_update on public.document_uploads for update to authenticated
  using (( SELECT
        CASE document_uploads.chosen_type
            WHEN 'general_bill' THEN (has_permission('bills.record') OR has_permission('bills.all'))
            WHEN 'utility_bill' THEN has_permission('bills.all')
            WHEN 'maintenance_bill' THEN has_permission('bills.all')
            WHEN 'stock_receipt' THEN has_permission('stock.delivery')
            WHEN 'blood_work' THEN has_permission('medical.blood_tests')
            WHEN 'clinic_visit_report' THEN has_permission('medical.visits', 'edit')
            WHEN 'resident_photo' THEN has_permission('photos.resident_add')
            WHEN 'shelter_photo' THEN has_permission('photos.shelter_add')
            ELSE false
        END))
  with check (( SELECT
        CASE document_uploads.chosen_type
            WHEN 'general_bill' THEN (has_permission('bills.record') OR has_permission('bills.all'))
            WHEN 'utility_bill' THEN has_permission('bills.all')
            WHEN 'maintenance_bill' THEN has_permission('bills.all')
            WHEN 'stock_receipt' THEN has_permission('stock.delivery')
            WHEN 'blood_work' THEN has_permission('medical.blood_tests')
            WHEN 'clinic_visit_report' THEN has_permission('medical.visits', 'edit')
            WHEN 'resident_photo' THEN has_permission('photos.resident_add')
            WHEN 'shelter_photo' THEN has_permission('photos.shelter_add')
            ELSE false
        END));

drop policy if exists meter_readings_select_perm on public.meter_readings;
create policy meter_readings_select_perm on public.meter_readings for select to authenticated
  using (((SELECT has_permission('bills.all'))
      or (SELECT has_permission('bills.sites', 'read'))));

drop policy if exists premises_select_perm on public.premises;
create policy premises_select_perm on public.premises for select to authenticated
  using (((SELECT has_permission('stock.delivery'))
      or (SELECT has_permission('medical.visits'))
      or (SELECT has_permission('bills.all'))
      or (SELECT has_permission('bills.sites'))));

drop policy if exists supplier_kinds_select_perm on public.supplier_kinds;
create policy supplier_kinds_select_perm on public.supplier_kinds for select to authenticated
  using (((SELECT has_permission('suppliers.directory', 'read'))
      or (SELECT has_permission('stock.delivery'))
      or (SELECT has_permission('stock.purchasing'))
      or (SELECT has_permission('bills.all'))
      or (SELECT has_permission('bills.sites'))
      or (SELECT has_permission('friends.manage'))
      or (SELECT has_permission('friends.view'))));

drop policy if exists supplier_locations_select_perm on public.supplier_locations;
create policy supplier_locations_select_perm on public.supplier_locations for select to authenticated
  using (((SELECT has_permission('suppliers.directory', 'read'))
      or (SELECT has_permission('stock.delivery'))
      or (SELECT has_permission('stock.purchasing'))
      or (SELECT has_permission('bills.all'))
      or (SELECT has_permission('bills.sites'))
      or (SELECT has_permission('friends.manage'))
      or (SELECT has_permission('friends.view'))));

drop policy if exists suppliers_select_perm on public.suppliers;
create policy suppliers_select_perm on public.suppliers for select to authenticated
  using (((SELECT has_permission('suppliers.directory', 'read'))
      or (SELECT has_permission('stock.delivery'))
      or (SELECT has_permission('stock.purchasing'))
      or (SELECT has_permission('bills.all'))
      or (SELECT has_permission('friends.manage'))
      or (SELECT has_permission('friends.view'))
      or (SELECT has_permission('merch.manage', 'read'))));

-- 4. The old tables (their triggers, policies and indexes go with them) and the job-bill void function.
drop function if exists public.void_maintenance_bill(uuid, uuid, text);
drop index if exists public.meter_readings_bill_idx;
alter table public.meter_readings drop column if exists utility_bill_id;
drop table if exists public.general_bills;
drop table if exists public.utility_bills;
drop table if exists public.maintenance_bills;

-- 5. The retired activities.
-- card_grants belongs to no shelter, so its audit trigger has none to stamp: off for this one delete.
alter table public.card_grants disable trigger audit_card_grants;
delete from card_grants where activity in ('bills.general', 'bills.utilities', 'maintenance.bills');
alter table public.card_grants enable trigger audit_card_grants;
delete from role_permissions where activity in ('bills.general', 'bills.utilities', 'maintenance.bills');
delete from permission_activities where key in ('bills.general', 'bills.utilities', 'maintenance.bills');

notify pgrst, 'reload schema';
