-- consumer: src/app/management/expenses/page.tsx, src/app/management/expenses/export/route.ts, src/app/api/bills/[kind]/[id]/route.ts, src/lib/bills/photos.ts
-- #bphfl t5. A bill may carry a PAYMENT SLIP (bank / PromptPay screenshot) as well as its tax receipt. Lutan, 2026-12-14.
--   PURPOSE NAME: 'payment_slip' (a third value beside 'bill' = the tax receipt/invoice and 'report'). Named for what it is.
--   ONLY on an owner_type 'bill' (the one-bill path): the constraint says so, and record_attachment refuses it elsewhere.
--   A slip is NOT a receipt: expense_report's receipt_count/receipt_file_id count purpose 'bill' only; a new payment_slip_count
--   column is the separate proof-of-payment signal. The visit-invoice arm of the attachments policy already requires purpose = 'bill',
--   so a visit page never opens a slip. Cards unchanged: the same bill_owner_can() / has_permission() checks. Re-runnable.
alter table attachments drop constraint if exists attachments_purpose_check;
alter table attachments add constraint attachments_purpose_check check (purpose in ('bill', 'report', 'payment_slip'));
alter table attachments drop constraint if exists attachments_report_on_visit_only;
alter table attachments add constraint attachments_report_on_visit_only check (
  purpose = 'bill' or (purpose = 'report' and owner_type = 'clinic_visit') or (purpose = 'payment_slip' and owner_type = 'bill'));

create or replace function public.record_attachment(
  p_owner_type attachment_owner_type,
  p_owner_id uuid,
  p_drive_file_id text,
  p_file_name text default null,
  p_sub_folder text default null,
  p_date_taken date default null,
  p_adoption_update_id uuid default null,
  p_purpose text default 'bill',
  p_media_kind text default 'photo'
)
returns table(attachment attachments, is_profile boolean)
language plpgsql security definer
set search_path to 'public'
as $$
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
    when 'maintenance_bill' then coalesce((select bill_owner_can(p_owner_type, true)), false)
    when 'utility_bill' then coalesce((select bill_owner_can(p_owner_type, true)), false)
    when 'general_bill' then coalesce((select bill_owner_can(p_owner_type, true)), false)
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
$$;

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
      from maintenance_bills m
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
