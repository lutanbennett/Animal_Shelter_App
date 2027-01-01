-- consumer: src/app/api/clinic-visits/[id]/report/route.ts, src/app/residents/[id]/edit/page.tsx
-- #pgfx2 t13: a document attached to a clinic visit may be a prescription or a procedure, not only a doctor's report.
-- The file hangs on the visit (owner_type 'clinic_visit') with that purpose; no prescription or procedure row is made,
-- because reading the file waits for the AI machine (#updct). record_attachment() also asks the card that records one.
-- #pgfx2 t5: resident_listed_by_appeal() says whether a running appeal lists a resident on the website without the
-- Ready for adoption tick, so the edit page can still offer the approvals.
-- Additive and re-runnable. Undo: restore the two constraints from 0553/0546 and record_attachment() from 0609, drop the function.

alter table public.attachments drop constraint if exists attachments_purpose_check;
alter table public.attachments add constraint attachments_purpose_check
  check (purpose in ('bill', 'report', 'payment_slip', 'retired_bill', 'prescription', 'procedure'));

alter table public.attachments drop constraint if exists attachments_report_on_visit_only;
alter table public.attachments add constraint attachments_report_on_visit_only check (
  (purpose = 'bill' or purpose = 'retired_bill' or (purpose in ('report', 'prescription', 'procedure') and owner_type = 'clinic_visit')
     or (purpose = 'payment_slip' and owner_type::text in ('bill', 'bill_remittance')))
  and (owner_type::text <> 'bill_remittance' or purpose = 'payment_slip'));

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
  if p_purpose is null or p_purpose not in ('bill', 'report', 'payment_slip', 'prescription', 'procedure') or (p_purpose in ('report', 'prescription', 'procedure') and p_owner_type <> 'clinic_visit') or (p_purpose = 'payment_slip' and p_owner_type::text not in ('bill', 'bill_remittance'))
     or (p_owner_type::text = 'bill_remittance' and p_purpose <> 'payment_slip') then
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
    when 'group_origin' then coalesce((select has_permission('reference.origins')), false)
    when 'clinic_visit' then coalesce((select bill_owner_can(p_owner_type, true)), false)
    when 'stock_receipt' then coalesce((select bill_owner_can(p_owner_type, true)), false)
    when 'stock_delivery' then coalesce((select bill_owner_can(p_owner_type, true)), false)
    when 'bill_inbox' then coalesce((select bill_owner_can(p_owner_type, true)), false)
    when 'bill' then coalesce((select bill_owner_can(p_owner_type, true)), false)
    when 'bill_remittance' then coalesce((select bill_owner_can(p_owner_type, true)), false)
    else false
  end;

  if not v_allowed then
    raise exception 'attachment.add_not_allowed';
  end if;

  -- #pgfx2 t13: a visit's prescription or procedure paper also asks the card that records one.
  if (p_purpose = 'prescription' and not coalesce((select has_permission('medical.prescriptions')), false))
     or (p_purpose = 'procedure' and not coalesce((select has_permission('medical.procedures')), false)) then
    raise exception 'attachment.add_not_allowed';
  end if;

  if p_owner_type::text = 'event' and not exists (select 1 from fundraising_events e where e.id = p_owner_id) then
    raise exception 'attachment.event_not_found';
  end if;

  if p_owner_type::text = 'group_origin' and not exists (
    select 1 from group_origins o where o.id = p_owner_id and o.shelter_id = current_shelter_id()
  ) then
    raise exception 'attachment.origin_not_found';
  end if;

  if p_owner_type::text = 'bill_remittance' and not exists (
    select 1 from bill_remittances r where r.id = p_owner_id and r.undone_at is null and r.shelter_id = current_shelter_id()
  ) then
    raise exception 'attachment.remittance_not_found';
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

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.record_attachment(attachment_owner_type, uuid, text, text, text, date, uuid, text, text) owner to rls_definer;
  end if;
end $$;

-- Security definer: a login that may read a resident need not be able to read appeals. It answers one yes/no, and only
-- to a login whose card opens the edit page or approves what the website shows.
create or replace function public.resident_listed_by_appeal(p_resident_id uuid)
  returns boolean
  language sql stable security definer set search_path = public
as $$
  select (coalesce((select has_permission('resident.record', 'read')), false)
       or coalesce((select has_permission('photos.approve')), false)
       or coalesce((select has_permission('text.approve')), false))
     and exists (select 1 from appeals a
                  where a.resident_id = p_resident_id
                    and a.shelter_id = current_shelter_id()
                    and private.appeal_running(a.published, a.status));
$$;
revoke all on function public.resident_listed_by_appeal(uuid) from public, anon;
grant execute on function public.resident_listed_by_appeal(uuid) to authenticated, service_role;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.resident_listed_by_appeal(uuid) owner to rls_definer;
  end if;
end $$;

notify pgrst, 'reload schema';
