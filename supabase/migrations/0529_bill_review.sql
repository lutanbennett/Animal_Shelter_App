-- consumer: src/app/bills/actions.ts, src/app/bills/page.tsx, src/lib/bills/save.ts, src/lib/permissions/cards.ts, src/lib/permissions/catalogue.ts
-- #bdsln step 3: a bill is recorded for review (photo, amount, short note), then finalised into bills or rejected.
--   bills.record    new activity, new card record_bill. A recorder writes only bills_inbox, never bills.
--   finalise_bill_card() / reject_bill_card()   the only ways a card leaves the queue. A card is stamped, never deleted.
-- String literals carry no semicolon and no double dash (check-migration-grants.mjs). Re-runnable.

select set_config('request.headers', json_build_object('x-shelter-id', (select id::text from shelters order by created_at, id limit 1))::text, true);

insert into permission_activities (key, kind, area, sort)
values ('bills.record', 'yesno', 'maintenance', 105)
on conflict (key) do update set kind = excluded.kind, area = excluded.area, sort = excluded.sort;

insert into card_grants (card, activity, level) values ('record_bill', 'bills.record', 2)
on conflict (card, activity) do update set level = excluded.level;

insert into card_features (card, feature_id)
select 'record_bill', cf.feature_id from card_features cf where cf.card = 'bills'
on conflict (card) do update set feature_id = excluded.feature_id;

select set_config('request.headers', '', true);

-- Who may use the waiting queue. The catalogue keeps the logins it had: it is no longer the same question.
create or replace function public.can_use_bills_inbox()
  returns boolean language sql stable
as $$
  select coalesce((select has_permission('bills.all')), false) or coalesce((select has_permission('bills.record')), false);
$$;

create or replace function public.can_see_bill_catalogue()
  returns boolean language sql stable
as $$
  select coalesce((select has_permission('bills.all')), false)
      or coalesce((select has_permission('stock.delivery')), false)
      or coalesce((select has_permission('medical.visits')), false)
      or coalesce((select has_permission('maintenance.bills')), false)
      or coalesce((select has_permission('bills.utilities')), false)
      or coalesce((select has_permission('bills.general')), false)
      or coalesce((select has_permission('bills.sites')), false);
$$;

-- A Bills card holder sees every card. A recorder sees their own.
create or replace function public.may_see_bill_card(p_card uuid)
  returns boolean language sql stable security definer set search_path = public
as $$
  select exists (select 1 from bills_inbox c
    where c.id = p_card and c.shelter_id = current_shelter_id()
      and ((select has_permission('bills.all')) or (c.taken_by = auth.uid() and (select has_permission('bills.record')))));
$$;

create or replace function public.bill_card_open(p_card uuid)
  returns boolean language sql stable security definer set search_path = public
as $$
  select ((select has_permission('bills.all')) or (select has_permission('bills.record')))
    and exists (select 1 from bills_inbox c where c.id = p_card and c.bill_id is null and c.rejected_at is null);
$$;

create or replace function public.bill_card_has_photo(p_card uuid)
  returns boolean language sql stable security definer set search_path = public
as $$
  select ((select has_permission('bills.all')) or (select has_permission('bills.record')))
    and exists (select 1 from attachments a where a.owner_type::text = 'bill_inbox' and a.owner_id = p_card);
$$;

drop policy if exists bills_inbox_perm on public.bills_inbox;
drop policy if exists bills_inbox_select on public.bills_inbox;
create policy bills_inbox_select on public.bills_inbox for select to authenticated
  using ((select has_permission('bills.all')) or ((select has_permission('bills.record')) and taken_by = auth.uid()));
drop policy if exists bills_inbox_insert on public.bills_inbox;
create policy bills_inbox_insert on public.bills_inbox for insert to authenticated
  with check (((select has_permission('bills.all')) or (select has_permission('bills.record'))) and taken_by = auth.uid() and bill_id is null and rejected_at is null);
drop policy if exists bills_inbox_update on public.bills_inbox;
create policy bills_inbox_update on public.bills_inbox for update to authenticated
  using (bill_id is null and rejected_at is null
    and ((select has_permission('bills.all')) or ((select has_permission('bills.record')) and taken_by = auth.uid())))
  with check ((select has_permission('bills.all')) or (select has_permission('bills.record')));
-- Delete is only the clean-up of a card that never got its photo.
drop policy if exists bills_inbox_delete on public.bills_inbox;
create policy bills_inbox_delete on public.bills_inbox for delete to authenticated
  using (bill_id is null and rejected_at is null and not public.bill_card_has_photo(id)
    and ((select has_permission('bills.all')) or ((select has_permission('bills.record')) and taken_by = auth.uid())));

revoke update on public.bills_inbox from authenticated;
grant update (amount, note, bill_date) on public.bills_inbox to authenticated;

-- A card's photos follow the card: seen by whoever sees it, and fixed once it is finalised or rejected. This is an arm of
-- the existing permissive policies (their live text, one arm added) and not a restrictive policy: the public views run as
-- rls_definer, a member of authenticated, and a restrictive policy there made anon's reads ask has_permission().
drop policy if exists attachments_bill_card_select on public.attachments;
drop policy if exists attachments_bill_card_update on public.attachments;
drop policy if exists attachments_bill_card_delete on public.attachments;
drop policy if exists attachments_select_perm on public.attachments;
create policy attachments_select_perm on public.attachments for select to authenticated
  using (
    case owner_type
      when 'bill_inbox' then (select has_permission('bills.all') or has_permission('bills.record')) and public.may_see_bill_card(owner_id)
      when 'resident' then (select case when lower(btrim(coalesce(attachments.sub_folder, ''), E' \t\r\n\f\v')) = 'medical'
             then has_permission('photos.resident_medical', 'read') else has_permission('resident.record', 'read') end)
      when 'blood_test' then (select has_permission('medical.blood_tests', 'read'))
      when 'procedure' then (select has_permission('medical.procedures', 'read'))
      when 'maintenance' then (select has_permission('maintenance.photos'))
      when 'project' then (select (has_permission('projects.photos') or has_permission('photos.approve')))
      when 'event' then (select (has_permission('events.run') or has_permission('photos.approve')))
      when 'clinic_visit' then (select bill_owner_can(owner_type, false))
      else (select bill_owner_can(owner_type, false))
    end
  );
drop policy if exists attachments_update_perm on public.attachments;
create policy attachments_update_perm on public.attachments for update to authenticated
  using (
    case owner_type
      when 'bill_inbox' then (select has_permission('bills.all') or has_permission('bills.record')) and public.may_see_bill_card(owner_id) and public.bill_card_open(owner_id)
      when 'resident' then (select has_permission('photos.resident_manage'))
      when 'blood_test' then (select has_permission('medical.blood_tests'))
      when 'procedure' then (select has_permission('medical.procedures'))
      when 'maintenance' then (select has_permission('maintenance.photos'))
      when 'project' then (select (has_permission('projects.photos') or can_approve_photos()))
      when 'event' then (select (has_permission('events.run') or can_approve_photos()))
      when 'clinic_visit' then (select bill_owner_can(owner_type, true))
      else (select bill_owner_can(owner_type, true))
    end
  )
  with check (
    case owner_type
      when 'bill_inbox' then (select has_permission('bills.all') or has_permission('bills.record')) and public.may_see_bill_card(owner_id)
      when 'resident' then (select has_permission('photos.resident_manage'))
      when 'blood_test' then (select has_permission('medical.blood_tests'))
      when 'procedure' then (select has_permission('medical.procedures'))
      when 'maintenance' then (select has_permission('maintenance.photos'))
      when 'project' then (select (has_permission('projects.photos') or can_approve_photos()))
      when 'event' then (select (has_permission('events.run') or can_approve_photos()))
      when 'clinic_visit' then (select bill_owner_can(owner_type, true))
      else (select bill_owner_can(owner_type, true))
    end
  );
drop policy if exists attachments_delete_perm on public.attachments;
create policy attachments_delete_perm on public.attachments for delete to authenticated
  using (
    case owner_type
      when 'bill_inbox' then (select has_permission('bills.all') or has_permission('bills.record')) and public.may_see_bill_card(owner_id) and public.bill_card_open(owner_id)
      when 'resident' then (select has_permission('photos.resident_manage'))
      when 'blood_test' then (select has_permission('medical.blood_tests'))
      when 'procedure' then (select has_permission('medical.procedures'))
      when 'maintenance' then (select has_permission('maintenance.photos'))
      when 'project' then (select (has_permission('projects.photos') or can_approve_photos()))
      when 'event' then (select (has_permission('events.run') or can_approve_photos()))
      when 'clinic_visit' then (select bill_owner_can(owner_type, true))
      else (select bill_owner_can(owner_type, true))
    end
  );

-- record_attachment() is definer and passes the policies by, so a page added to a card is checked here.
create or replace function public.bill_card_photo_check()
  returns trigger language plpgsql set search_path = public
as $$
begin
  if new.owner_type::text = 'bill_inbox' and auth.uid() is not null
     and not (public.may_see_bill_card(new.owner_id) and public.bill_card_open(new.owner_id)) then
    raise exception 'bill.card_done';
  end if;
  return new;
end;
$$;
drop trigger if exists bill_card_photo_check on public.attachments;
create trigger bill_card_photo_check before insert on public.attachments
  for each row execute function public.bill_card_photo_check();

-- Finalise: save the bill, move the photos onto it and stamp the card, all or nothing.
create or replace function public.finalise_bill_card(p_card uuid, p_bill jsonb, p_lines jsonb)
  returns uuid language plpgsql security definer set search_path = public
as $$
declare
  v_bill uuid;
begin
  if not coalesce((select has_permission('bills.all')), false) then
    raise exception 'bill.save_not_allowed' using errcode = '42501';
  end if;
  perform 1 from bills_inbox where id = p_card and shelter_id = current_shelter_id() and bill_id is null and rejected_at is null for update;
  if not found or nullif(p_bill ->> 'id', '') is not null then
    raise exception 'bill.card_done';
  end if;
  v_bill := save_bill(p_bill, p_lines);
  update attachments set owner_type = 'bill', owner_id = v_bill where owner_type::text = 'bill_inbox' and owner_id = p_card;
  update bills_inbox set bill_id = v_bill where id = p_card;
  return v_bill;
end;
$$;

create or replace function public.reject_bill_card(p_card uuid, p_reason text)
  returns void language plpgsql security definer set search_path = public
as $$
begin
  if not coalesce((select has_permission('bills.all')), false) then
    raise exception 'bill.save_not_allowed' using errcode = '42501';
  end if;
  if nullif(btrim(coalesce(p_reason, '')), '') is null then
    raise exception 'bill.reason_needed';
  end if;
  update bills_inbox set rejected_at = now(), rejected_by = auth.uid(), reject_reason = btrim(p_reason)
   where id = p_card and shelter_id = current_shelter_id() and bill_id is null and rejected_at is null;
  if not found then
    raise exception 'bill.card_done';
  end if;
end;
$$;

revoke all on function public.may_see_bill_card(uuid) from public, anon;
grant execute on function public.may_see_bill_card(uuid) to authenticated, service_role;
revoke all on function public.bill_card_open(uuid) from public, anon;
grant execute on function public.bill_card_open(uuid) to authenticated, service_role;
revoke all on function public.bill_card_has_photo(uuid) from public, anon;
grant execute on function public.bill_card_has_photo(uuid) to authenticated, service_role;
revoke all on function public.finalise_bill_card(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.finalise_bill_card(uuid, jsonb, jsonb) to authenticated, service_role;
revoke all on function public.reject_bill_card(uuid, text) from public, anon;
grant execute on function public.reject_bill_card(uuid, text) to authenticated, service_role;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.may_see_bill_card(uuid) owner to rls_definer;
    alter function public.bill_card_open(uuid) owner to rls_definer;
    alter function public.bill_card_has_photo(uuid) owner to rls_definer;
    alter function public.finalise_bill_card(uuid, jsonb, jsonb) owner to rls_definer;
    alter function public.reject_bill_card(uuid, text) owner to rls_definer;
  end if;
end $$;

-- A waiting card is in no expense figure: the count is of cards still in the queue.
create or replace function public.expense_waiting_count()
  returns integer language plpgsql stable security definer set search_path = public
as $$
begin
  if not coalesce((select has_permission('reports.expenses', 'read')), false) then
    raise exception 'reports.expenses is needed to read the expense report' using errcode = '42501';
  end if;
  return (select count(*)::int from bills_inbox where bill_id is null and rejected_at is null)
       + (select count(*)::int from stock_deliveries where kind_id is null);
end;
$$;

-- The upload centre files one kind of bill now: a receipt card, for whoever may record or enter bills.
drop policy if exists document_uploads_select on public.document_uploads;
drop policy if exists document_uploads_insert on public.document_uploads;
drop policy if exists document_uploads_update on public.document_uploads;

create policy document_uploads_select on public.document_uploads for select to authenticated using (
  (select case chosen_type
    when 'general_bill'        then has_permission('bills.record') or has_permission('bills.all')
    when 'utility_bill'        then has_permission('bills.utilities')
    when 'maintenance_bill'    then has_permission('maintenance.bills')
    when 'stock_receipt'       then has_permission('stock.delivery')
    when 'blood_work'          then has_permission('medical.blood_tests')
    when 'clinic_visit_report' then has_permission('medical.visits', 'read')
    when 'resident_photo'      then has_permission('photos.resident_add')
    when 'shelter_photo'       then has_permission('photos.shelter_add')
    else false end));

create policy document_uploads_insert on public.document_uploads for insert to authenticated with check (
  uploaded_by = auth.uid() and
  (select case chosen_type
    when 'general_bill'        then has_permission('bills.record') or has_permission('bills.all')
    when 'utility_bill'        then has_permission('bills.utilities')
    when 'maintenance_bill'    then has_permission('maintenance.bills')
    when 'stock_receipt'       then has_permission('stock.delivery')
    when 'blood_work'          then has_permission('medical.blood_tests')
    when 'clinic_visit_report' then has_permission('medical.visits', 'edit')
    when 'resident_photo'      then has_permission('photos.resident_add')
    when 'shelter_photo'       then has_permission('photos.shelter_add')
    else false end));

create policy document_uploads_update on public.document_uploads for update to authenticated
  using (
  (select case chosen_type
    when 'general_bill'        then has_permission('bills.record') or has_permission('bills.all')
    when 'utility_bill'        then has_permission('bills.utilities')
    when 'maintenance_bill'    then has_permission('maintenance.bills')
    when 'stock_receipt'       then has_permission('stock.delivery')
    when 'blood_work'          then has_permission('medical.blood_tests')
    when 'clinic_visit_report' then has_permission('medical.visits', 'edit')
    when 'resident_photo'      then has_permission('photos.resident_add')
    when 'shelter_photo'       then has_permission('photos.shelter_add')
    else false end))
  with check (
  (select case chosen_type
    when 'general_bill'        then has_permission('bills.record') or has_permission('bills.all')
    when 'utility_bill'        then has_permission('bills.utilities')
    when 'maintenance_bill'    then has_permission('maintenance.bills')
    when 'stock_receipt'       then has_permission('stock.delivery')
    when 'blood_work'          then has_permission('medical.blood_tests')
    when 'clinic_visit_report' then has_permission('medical.visits', 'edit')
    when 'resident_photo'      then has_permission('photos.resident_add')
    when 'shelter_photo'       then has_permission('photos.shelter_add')
    else false end));

notify pgrst, 'reload schema';
