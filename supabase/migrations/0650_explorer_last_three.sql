-- consumer: src/lib/explorer/spec.ts, src/app/management/explorer/page.tsx
-- #xprpt t5: the last three subjects: maintenance jobs, shop orders, animal reports from the public. Replaces explorer_base and
-- explorer_rowset (bodies of 0647, one new branch each). Each asks first, 42501 naming it, what that table's select policy asks:
--   maintenance_jobs  maintenance.jobs read     metrics raised, completed   by status, place (never the typed place), due
--   shop_orders       merch.manage read         metrics orders, value (not cancelled)   by status, region, payment; no buyer field
--   animal_reports    animal_report.manage read metric  reports             by kind, species, status; no free text, place or contact
-- Anything else raises 22023. See docs/decisions/2026-12-28-explorer-last-three.md.
-- Down: re-run the explorer_base and explorer_rowset definitions from 0647.

create or replace function public.explorer_base(p_subject text, p_metric text, p_from date, p_to date)
returns table (row_id uuid, link_id uuid, d date, a text, b text, c text, val numeric, label text)
language plpgsql stable security invoker set search_path = public, pg_temp
as $$
begin
  if p_subject = 'expenses' then
    if not coalesce((select has_permission('reports.expenses', 'read')), false) then
      raise exception 'reports.expenses is needed to explore expenses' using errcode = '42501';
    end if;
    if p_metric not in ('total', 'count', 'vat') then raise exception 'unknown metric % for expenses', p_metric using errcode = '22023'; end if;
    return query
      select e.row_id, e.bill_id, e.bill_date, coalesce(e.kind_label, '(no kind)'), coalesce(e.parent_label, e.kind_label, '(no kind)'),
             coalesce(e.supplier_name, '(no supplier)'),
             case p_metric when 'total' then e.amount when 'vat' then coalesce(e.vat_amount, 0) else 1::numeric end,
             coalesce(e.note, e.kind_label, 'expense')
        from public.expense_report(p_from, p_to) e;
  elsif p_subject = 'residents' then
    if not coalesce((select has_permission('resident.record', 'read')), false) then
      raise exception 'resident.record is needed to explore residents' using errcode = '42501';
    end if;
    if p_metric = 'arrivals' then
      return query
        select r.id, r.id, r.intake_date, coalesce(r.species, 'unknown'), coalesce(r.sex, 'unknown'), coalesce(r.size::text, 'unknown'), 1::numeric, r.name
          from public.residents r where r.intake_date >= p_from and r.intake_date <= p_to;
    elsif p_metric in ('adoptions', 'deaths') then
      return query
        select ph.id, r.id, (ph.start_date at time zone 'Asia/Bangkok')::date, coalesce(r.species, 'unknown'), coalesce(r.sex, 'unknown'), coalesce(r.size::text, 'unknown'), 1::numeric, r.name
          from public.placement_history ph join public.residents r on r.id = ph.resident_id
         where ph.placement_type::text = case p_metric when 'adoptions' then 'Adopt' else 'Deceased' end
           and (ph.start_date at time zone 'Asia/Bangkok')::date >= p_from and (ph.start_date at time zone 'Asia/Bangkok')::date <= p_to;
    else
      raise exception 'unknown metric % for residents', p_metric using errcode = '22023';
    end if;
  elsif p_subject = 'clinic_visits' then
    if not coalesce((select has_permission('medical.visits', 'read')), false) then
      raise exception 'medical.visits is needed to explore clinic visits' using errcode = '42501';
    end if;
    if p_metric <> 'visits' then raise exception 'unknown metric % for clinic_visits', p_metric using errcode = '22023'; end if;
    return query
      select v.id, v.resident_id, (v.appointment_date at time zone 'Asia/Bangkok')::date, v.status::text, coalesce(nullif(v.doctor_name, ''), '(none)'),
             coalesce(r.species, 'unknown'), 1::numeric, coalesce(r.name || ' - ', '') || coalesce(v.reason, 'visit')
        from public.clinic_visits v left join public.residents r on r.id = v.resident_id
       where v.archived_at is null
         and (v.appointment_date at time zone 'Asia/Bangkok')::date >= p_from and (v.appointment_date at time zone 'Asia/Bangkok')::date <= p_to;
  elsif p_subject = 'blood_tests' then
    if not coalesce((select has_permission('medical.blood_tests', 'read')), false) then
      raise exception 'medical.blood_tests is needed to explore blood tests' using errcode = '42501';
    end if;
    if p_metric <> 'tests' then raise exception 'unknown metric % for blood_tests', p_metric using errcode = '22023'; end if;
    return query
      select bt.id, bt.resident_id, bt.date, coalesce(t.name, '(no panel)'), coalesce(r.species, 'unknown'),
             coalesce(nullif(v.doctor_name, ''), '(none)'), 1::numeric, coalesce(r.name || ' - ', '') || coalesce(t.name, 'blood test')
        from public.blood_tests bt
        left join public.blood_test_types t on t.id = bt.blood_test_type_id
        left join public.residents r on r.id = bt.resident_id
        left join public.clinic_visits v on v.id = bt.clinic_visit_id
       where bt.date >= p_from and bt.date <= p_to;
  elsif p_subject = 'deliveries' then
    if not coalesce((select has_permission('stock.delivery', 'read')), false) then
      raise exception 'stock.delivery is needed to explore deliveries' using errcode = '42501';
    end if;
    if p_metric <> 'receipts' then raise exception 'unknown metric % for deliveries', p_metric using errcode = '22023'; end if;
    return query
      select sr.id, coalesce(sr.delivery_id, sr.id), (sr.received_at at time zone 'Asia/Bangkok')::date,
             coalesce(c.name, '(no supplier)'),
             case sr.item_kind when 'medication' then 'Medication' when 'diet_type' then 'Diet' else 'Typed line' end,
             coalesce(m.name, dt.name, nullif(btrim(sr.description), ''), '(unnamed)'), 1::numeric,
             coalesce(m.name, dt.name, nullif(btrim(sr.description), ''), 'delivery line')
        from public.stock_receipts sr
        left join public.suppliers c on c.id = sr.supplier_id
        left join public.medication m on m.id = sr.medication_id
        left join public.diet_types dt on dt.id = sr.diet_type_id
       where (sr.received_at at time zone 'Asia/Bangkok')::date >= p_from and (sr.received_at at time zone 'Asia/Bangkok')::date <= p_to;
  elsif p_subject = 'donations' then
    if not coalesce((select has_permission('donation.receipt')), false) then
      raise exception 'donation.receipt is needed to explore donations' using errcode = '42501';
    end if;
    if p_metric not in ('gifts', 'amount') then raise exception 'unknown metric % for donations', p_metric using errcode = '22023'; end if;
    return query
      select dn.id, dn.id, dn.received_on, dn.method, dn.designation, coalesce(ap.title, '(no appeal)'),
             case p_metric when 'amount' then coalesce((select sum(l.amount) from public.donation_lines l where l.donation_id = dn.id), 0) else 1::numeric end,
             replace(dn.method, '_', ' ') || ' - ' || dn.designation
        from public.donations dn
        left join public.appeals ap on ap.id = dn.designation_appeal_id
       where dn.received_on >= p_from and dn.received_on <= p_to;
  elsif p_subject = 'prescriptions' then
    if not coalesce((select has_permission('medical.prescriptions', 'read')), false) then
      raise exception 'medical.prescriptions is needed to explore prescriptions' using errcode = '42501';
    end if;
    if p_metric <> 'prescriptions' then raise exception 'unknown metric % for prescriptions', p_metric using errcode = '22023'; end if;
    return query
      select rx.id, rx.resident_id, rx.start_date, coalesce(m.name, '(no medication)'), coalesce(r.species, 'unknown'),
             case when rx.end_date is null or rx.end_date >= current_date then 'Current' else 'Ended' end, 1::numeric,
             coalesce(r.name || ' - ', '') || coalesce(m.name, 'prescription')
        from public.prescriptions rx
        left join public.medication m on m.id = rx.medication_id
        left join public.residents r on r.id = rx.resident_id
       where rx.archived_at is null and rx.start_date >= p_from and rx.start_date <= p_to;
  elsif p_subject = 'placements' then
    if not coalesce((select has_permission('resident.record', 'read')), false) then
      raise exception 'resident.record is needed to explore adoptions and fosters' using errcode = '42501';
    end if;
    if p_metric not in ('started', 'ended') then raise exception 'unknown metric % for placements', p_metric using errcode = '22023'; end if;
    return query
      select ph.id, ph.resident_id,
             (case p_metric when 'ended' then ph.end_date else ph.start_date end at time zone 'Asia/Bangkok')::date,
             ph.placement_type::text, coalesce(r.species, 'unknown'),
             case when ph.end_date is null then 'Open' else 'Ended' end, 1::numeric,
             coalesce(r.name || ' - ', '') || ph.placement_type::text
        from public.placement_history ph
        join public.residents r on r.id = ph.resident_id
       where ph.placement_type::text in ('Adopt', 'Foster')
         and (p_metric = 'started' or ph.end_date is not null)
         and (case p_metric when 'ended' then ph.end_date else ph.start_date end at time zone 'Asia/Bangkok')::date >= p_from
         and (case p_metric when 'ended' then ph.end_date else ph.start_date end at time zone 'Asia/Bangkok')::date <= p_to;
  elsif p_subject = 'suppliers' then
    if not coalesce((select has_permission('bills.all')), false) then
      raise exception 'bills.all is needed to explore bills by supplier' using errcode = '42501';
    end if;
    if p_metric not in ('bills', 'spend') then raise exception 'unknown metric % for suppliers', p_metric using errcode = '22023'; end if;
    return query
      select b.id, b.id, b.bill_date, coalesce(sp.name, '(no supplier)'),
             coalesce((select case when count(distinct bl.kind_id) = 1 then max(bk.label) else 'Several types' end
                         from public.bill_lines bl join public.bill_kinds bk on bk.id = bl.kind_id where bl.bill_id = b.id), '(no lines)'),
             case when b.vat_amount is null then 'No VAT' else 'VAT' end,
             case p_metric when 'spend' then b.amount else 1::numeric end,
             coalesce(sp.name, '(no supplier)') || ' - ' || to_char(b.amount, 'FM999999990.00')
        from public.bills b
        left join public.suppliers sp on sp.id = b.supplier_id
       where b.voided_at is null and b.duplicate_of is null and b.bill_date is not null
         and b.bill_date >= p_from and b.bill_date <= p_to;
  elsif p_subject = 'vaccinations' then
    if not coalesce((select has_permission('medical.immunizations', 'read')), false) then
      raise exception 'medical.immunizations is needed to explore vaccinations' using errcode = '42501';
    end if;
    if p_metric <> 'vaccinations' then raise exception 'unknown metric % for vaccinations', p_metric using errcode = '22023'; end if;
    return query
      select ir.id, ir.resident_id, ir.date_administered, coalesce(it.name, '(no vaccine)'), coalesce(r.species, 'unknown'),
             case when it.is_mandatory then 'Mandatory' else 'Optional' end, 1::numeric,
             coalesce(r.name || ' - ', '') || coalesce(it.name, 'vaccination')
        from public.immunization_records ir
        left join public.picker_immunization_types it on it.id = ir.immunization_type_id
        left join public.residents r on r.id = ir.resident_id
       where ir.archived_at is null and ir.date_administered >= p_from and ir.date_administered <= p_to;
  elsif p_subject = 'utilities' then
    if not coalesce((select has_permission('bills.all')), false) then
      raise exception 'bills.all is needed to explore utility readings' using errcode = '42501';
    end if;
    if p_metric not in ('readings', 'units') then raise exception 'unknown metric % for utilities', p_metric using errcode = '22023'; end if;
    return query
      select mr.id, mr.id, mr.period_end, coalesce(pr.name, '(no property)'), coalesce(bk.label, '(no type)'),
             ba.supplier || coalesce(' ' || nullif(btrim(ba.account_ref), ''), ''),
             case p_metric when 'units' then coalesce(mr.units_used, mr.closing_reading - mr.opening_reading, 0) else 1::numeric end,
             coalesce(pr.name || ' - ', '') || coalesce(bk.label, 'reading') || ' ' || to_char(mr.period_end, 'YYYY-MM-DD')
        from public.meter_readings mr
        join public.bill_accounts ba on ba.id = mr.account_id
        left join public.premises pr on pr.id = ba.premises_id
        left join public.bill_kinds bk on bk.id = ba.kind_id
       where mr.period_end >= p_from and mr.period_end <= p_to;
  elsif p_subject = 'repayments' then
    if not coalesce((select has_permission('bills.reimburse')), false) then
      raise exception 'bills.reimburse is needed to explore repayments' using errcode = '42501';
    end if;
    if p_metric not in ('repayments', 'repaid') then raise exception 'unknown metric % for repayments', p_metric using errcode = '22023'; end if;
    return query
      select rm.id, rm.id, rm.paid_on,
             case when rm.paid_to_contact_id is not null then 'Contact' else 'Staff sign-in' end,
             case when rm.undone_at is null then 'Repaid' else 'Undone' end,
             case (select count(*) from public.bill_remittance_bills rb where rb.remittance_id = rm.id) when 0 then 'No bills' when 1 then 'One bill' else 'Several bills' end,
             case p_metric when 'repaid' then rm.amount else 1::numeric end,
             'Repayment ' || to_char(rm.paid_on, 'YYYY-MM-DD') || ' - ' || to_char(rm.amount, 'FM999999990.00')
        from public.bill_remittances rm
       where rm.paid_on >= p_from and rm.paid_on <= p_to;
  elsif p_subject = 'procedures' then
    if not coalesce((select has_permission('medical.procedures', 'read')), false) then
      raise exception 'medical.procedures is needed to explore procedures' using errcode = '42501';
    end if;
    if p_metric <> 'procedures' then raise exception 'unknown metric % for procedures', p_metric using errcode = '22023'; end if;
    return query
      select pc.id, pc.resident_id, pc.date, coalesce(pt.name, '(no type)'), coalesce(r.species, 'unknown'),
             case when pc.clinic_visit_id is null then 'No clinic visit' else 'At a clinic visit' end, 1::numeric,
             coalesce(r.name || ' - ', '') || coalesce(pt.name, 'procedure')
        from public.procedures pc
        left join public.procedure_types pt on pt.id = pc.procedure_type_id
        left join public.residents r on r.id = pc.resident_id
       where pc.date >= p_from and pc.date <= p_to;
  elsif p_subject = 'hospital_stays' then
    if not coalesce((select has_permission('resident.record', 'read')), false) then
      raise exception 'resident.record is needed to explore hospital stays' using errcode = '42501';
    end if;
    if p_metric not in ('stays', 'days') then raise exception 'unknown metric % for hospital_stays', p_metric using errcode = '22023'; end if;
    return query
      select ph.id, ph.resident_id, (ph.start_date at time zone 'Asia/Bangkok')::date,
             coalesce(r.species, 'unknown'), coalesce(r.sex, 'unknown'),
             case when ph.end_date is null then 'Still in hospital' else 'Left hospital' end,
             case p_metric when 'days' then greatest(1, (coalesce(ph.end_date, now()) at time zone 'Asia/Bangkok')::date - (ph.start_date at time zone 'Asia/Bangkok')::date)::numeric else 1::numeric end,
             coalesce(r.name, 'hospital stay')
        from public.placement_history ph
        join public.residents r on r.id = ph.resident_id
       where ph.placement_type::text = 'SendToHospital'
         and (ph.start_date at time zone 'Asia/Bangkok')::date >= p_from and (ph.start_date at time zone 'Asia/Bangkok')::date <= p_to;
  elsif p_subject = 'weighings' then
    if not coalesce((select has_permission('medical.weight', 'read')), false) then
      raise exception 'medical.weight is needed to explore weighings' using errcode = '42501';
    end if;
    if p_metric <> 'weighings' then raise exception 'unknown metric % for weighings', p_metric using errcode = '22023'; end if;
    return query
      select w.id, w.resident_id, w.date, coalesce(r.species, 'unknown'), coalesce(r.sex, 'unknown'), coalesce(r.size::text, 'unknown'),
             1::numeric, coalesce(r.name || ' - ', '') || w.weight_kg::text || ' kg'
        from public.weight w
        left join public.residents r on r.id = w.resident_id
       where w.archived_at is null and w.date >= p_from and w.date <= p_to;
  elsif p_subject = 'maintenance_jobs' then
    if not coalesce((select has_permission('maintenance.jobs', 'read')), false) then
      raise exception 'maintenance.jobs is needed to explore maintenance jobs' using errcode = '42501';
    end if;
    if p_metric not in ('raised', 'completed') then raise exception 'unknown metric % for maintenance_jobs', p_metric using errcode = '22023'; end if;
    return query
      select m.id, m.id, case p_metric when 'completed' then m.date_completed else m.date_created end, m.status::text,
             case when m.enclosure_id is not null then 'Enclosure' when m.zone_id is not null then 'Zone' else 'Elsewhere' end,
             case when m.due_date is null then 'No due date' when coalesce(m.date_completed, shelter_today()) > m.due_date then 'Late' else 'Not late' end, 1::numeric,
             coalesce(m.job_code || ' - ', '') || m.title
        from public.maintenance m
       where (case p_metric when 'completed' then m.date_completed else m.date_created end) >= p_from
         and (case p_metric when 'completed' then m.date_completed else m.date_created end) <= p_to;
  elsif p_subject = 'shop_orders' then
    if not coalesce((select has_permission('merch.manage', 'read')), false) then
      raise exception 'merch.manage is needed to explore shop orders' using errcode = '42501';
    end if;
    if p_metric not in ('orders', 'value') then raise exception 'unknown metric % for shop_orders', p_metric using errcode = '22023'; end if;
    return query
      select o.id, o.id, (o.created_at at time zone 'Asia/Bangkok')::date, o.payment_state,
             case o.region when 'thailand' then 'Thailand' else 'Overseas' end,
             case o.payment_method when 'promptpay' then 'PromptPay' when 'wise_transfer' then 'Wise transfer' else 'Wise link' end,
             case p_metric when 'value' then o.total_thb else 1::numeric end,
             o.order_no || ' - ' || o.payment_state
        from public.merch_orders o
       where (p_metric = 'orders' or o.payment_state <> 'cancelled')
         and (o.created_at at time zone 'Asia/Bangkok')::date >= p_from and (o.created_at at time zone 'Asia/Bangkok')::date <= p_to;
  elsif p_subject = 'animal_reports' then
    if not coalesce((select has_permission('animal_report.manage', 'read')), false) then
      raise exception 'animal_report.manage is needed to explore animal reports' using errcode = '42501';
    end if;
    if p_metric <> 'reports' then raise exception 'unknown metric % for animal_reports', p_metric using errcode = '22023'; end if;
    -- A member of the public wrote these: description, location, name, phone, email and photo are never selected.
    return query
      select ar.id, ar.id, (ar.created_at at time zone 'Asia/Bangkok')::date, ar.kind, ar.species, ar.status, 1::numeric,
             ar.kind || ' - ' || ar.species
        from public.animal_reports ar
       where (ar.created_at at time zone 'Asia/Bangkok')::date >= p_from and (ar.created_at at time zone 'Asia/Bangkok')::date <= p_to;
  else
    raise exception 'unknown subject %', p_subject using errcode = '22023';
  end if;
end $$;

create or replace function public.explorer_rowset(p_subject text, p_metric text, p_dimension text, p_grain text, p_filters jsonb, p_from date, p_to date)
returns table (row_id uuid, link_id uuid, d date, a text, b text, c text, val numeric, label text, bucket text)
language plpgsql stable security invoker set search_path = public, pg_temp
as $$
declare
  v_dimcol text; v_fl jsonb := '[]'::jsonb; f jsonb; v_col text; v_op text;
begin
  if p_subject not in ('expenses', 'residents', 'clinic_visits', 'blood_tests', 'deliveries', 'donations', 'prescriptions', 'placements', 'suppliers', 'vaccinations', 'utilities', 'repayments', 'procedures', 'hospital_stays', 'weighings', 'maintenance_jobs', 'shop_orders', 'animal_reports') then raise exception 'unknown subject %', p_subject using errcode = '22023'; end if;
  if p_from is null or p_to is null or p_from > p_to then raise exception 'a date range is needed, from not after to' using errcode = '22023'; end if;
  if p_grain not in ('day', 'week', 'month', 'year') then raise exception 'unknown time grain %', p_grain using errcode = '22023'; end if;
  -- the approved groupings: the same three names for each subject, mapped to the common columns
  v_dimcol := case
    when p_dimension in ('none', 'time') then p_dimension
    when p_subject = 'expenses' then case p_dimension when 'kind' then 'a' when 'parent_kind' then 'b' when 'supplier' then 'c' end
    when p_subject = 'residents' then case p_dimension when 'species' then 'a' when 'sex' then 'b' when 'size' then 'c' end
    when p_subject = 'blood_tests' then case p_dimension when 'panel' then 'a' when 'species' then 'b' when 'doctor' then 'c' end
    when p_subject = 'deliveries' then case p_dimension when 'supplier' then 'a' when 'line_type' then 'b' when 'item' then 'c' end
    when p_subject = 'donations' then case p_dimension when 'channel' then 'a' when 'designation' then 'b' when 'appeal' then 'c' end
    when p_subject = 'prescriptions' then case p_dimension when 'medication' then 'a' when 'species' then 'b' when 'status' then 'c' end
    when p_subject = 'placements' then case p_dimension when 'placement_type' then 'a' when 'species' then 'b' when 'status' then 'c' end
    when p_subject = 'suppliers' then case p_dimension when 'supplier' then 'a' when 'bill_type' then 'b' when 'vat' then 'c' end
    when p_subject = 'vaccinations' then case p_dimension when 'vaccine' then 'a' when 'species' then 'b' when 'requirement' then 'c' end
    when p_subject = 'utilities' then case p_dimension when 'property' then 'a' when 'utility' then 'b' when 'account' then 'c' end
    when p_subject = 'repayments' then case p_dimension when 'payee_type' then 'a' when 'status' then 'b' when 'bills_covered' then 'c' end
    when p_subject = 'procedures' then case p_dimension when 'procedure' then 'a' when 'species' then 'b' when 'visit' then 'c' end
    when p_subject = 'hospital_stays' then case p_dimension when 'species' then 'a' when 'sex' then 'b' when 'status' then 'c' end
    when p_subject = 'weighings' then case p_dimension when 'species' then 'a' when 'sex' then 'b' when 'size' then 'c' end
    when p_subject = 'maintenance_jobs' then case p_dimension when 'status' then 'a' when 'place' then 'b' when 'due' then 'c' end
    when p_subject = 'shop_orders' then case p_dimension when 'status' then 'a' when 'region' then 'b' when 'payment' then 'c' end
    when p_subject = 'animal_reports' then case p_dimension when 'kind' then 'a' when 'species' then 'b' when 'status' then 'c' end
    else case p_dimension when 'status' then 'a' when 'doctor' then 'b' when 'species' then 'c' end
  end;
  if v_dimcol is null then raise exception 'unknown dimension % for %', p_dimension, p_subject using errcode = '22023'; end if;
  if p_filters is null or jsonb_typeof(p_filters) <> 'array' then raise exception 'filters must be a list' using errcode = '22023'; end if;
  for f in select * from jsonb_array_elements(p_filters) loop
    if jsonb_typeof(f) <> 'object' then raise exception 'a filter must be an object' using errcode = '22023'; end if;
    v_col := case
      when p_subject = 'expenses' then case f ->> 'field' when 'kind' then 'a' when 'parent_kind' then 'b' when 'supplier' then 'c' end
      when p_subject = 'residents' then case f ->> 'field' when 'species' then 'a' when 'sex' then 'b' when 'size' then 'c' end
      when p_subject = 'blood_tests' then case f ->> 'field' when 'panel' then 'a' when 'species' then 'b' when 'doctor' then 'c' end
      when p_subject = 'deliveries' then case f ->> 'field' when 'supplier' then 'a' when 'line_type' then 'b' when 'item' then 'c' end
      when p_subject = 'donations' then case f ->> 'field' when 'channel' then 'a' when 'designation' then 'b' when 'appeal' then 'c' end
      when p_subject = 'prescriptions' then case f ->> 'field' when 'medication' then 'a' when 'species' then 'b' when 'status' then 'c' end
      when p_subject = 'placements' then case f ->> 'field' when 'placement_type' then 'a' when 'species' then 'b' when 'status' then 'c' end
      when p_subject = 'suppliers' then case f ->> 'field' when 'supplier' then 'a' when 'bill_type' then 'b' when 'vat' then 'c' end
      when p_subject = 'vaccinations' then case f ->> 'field' when 'vaccine' then 'a' when 'species' then 'b' when 'requirement' then 'c' end
      when p_subject = 'utilities' then case f ->> 'field' when 'property' then 'a' when 'utility' then 'b' when 'account' then 'c' end
      when p_subject = 'repayments' then case f ->> 'field' when 'payee_type' then 'a' when 'status' then 'b' when 'bills_covered' then 'c' end
      when p_subject = 'procedures' then case f ->> 'field' when 'procedure' then 'a' when 'species' then 'b' when 'visit' then 'c' end
      when p_subject = 'hospital_stays' then case f ->> 'field' when 'species' then 'a' when 'sex' then 'b' when 'status' then 'c' end
      when p_subject = 'weighings' then case f ->> 'field' when 'species' then 'a' when 'sex' then 'b' when 'size' then 'c' end
      when p_subject = 'maintenance_jobs' then case f ->> 'field' when 'status' then 'a' when 'place' then 'b' when 'due' then 'c' end
      when p_subject = 'shop_orders' then case f ->> 'field' when 'status' then 'a' when 'region' then 'b' when 'payment' then 'c' end
      when p_subject = 'animal_reports' then case f ->> 'field' when 'kind' then 'a' when 'species' then 'b' when 'status' then 'c' end
      else case f ->> 'field' when 'status' then 'a' when 'doctor' then 'b' when 'species' then 'c' end
    end;
    if v_col is null then raise exception 'unknown filter field % for %', f ->> 'field', p_subject using errcode = '22023'; end if;
    v_op := case f ->> 'op' when 'eq' then 'eq' when 'neq' then 'neq' when 'in' then 'in' end;
    if v_op is null then raise exception 'unknown filter operator %', f ->> 'op' using errcode = '22023'; end if;
    if v_op = 'in' and jsonb_typeof(f -> 'value') <> 'array' then raise exception 'operator in needs a list' using errcode = '22023'; end if;
    if v_op <> 'in' and jsonb_typeof(f -> 'value') <> 'string' then raise exception 'operator % needs one text value', v_op using errcode = '22023'; end if;
    v_fl := v_fl || jsonb_build_array(jsonb_build_object('col', v_col, 'op', v_op,
      'vals', case when v_op = 'in' then f -> 'value' else jsonb_build_array(f -> 'value') end));
  end loop;

  return query
    select x.row_id, x.link_id, x.d, x.a, x.b, x.c, x.val, x.label,
           case v_dimcol when 'a' then x.a when 'b' then x.b when 'c' then x.c
             when 'time' then to_char(date_trunc(p_grain, x.d::timestamp), 'YYYY-MM-DD') else 'All' end
      from public.explorer_base(p_subject, p_metric, p_from, p_to) x
     where public.explorer_row_ok(x.a, x.b, x.c, v_fl);
end $$;

