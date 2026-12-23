-- consumer: src/app/admin/origins/page.tsx, src/app/admin/origins/actions.ts, src/app/api/origins/[id]/photos/route.ts, src/app/api/origins/[id]/videos/start/route.ts, src/app/api/origins/[id]/videos/finish/route.ts, src/lib/permissions/cards.ts
--
-- #ostry t2 + t4: a screen for origins, with their photos and videos. docs/decisions/2026-12-23-origins-screen.md is the paper.
--
--   1. The attachment owner type 'group_origin'. It is only ever compared as TEXT below (a value added in a transaction cannot be used in
--      it as the enum), so one file does both halves.
--   2. The activity reference.origins (level) and the card edit_origins: edit a shelter's origins and their media. Given to no role.
--      Reading rides it too: Read opens the list, Edit changes it. The intake form keeps reading through resident.register.
--   3. group_origins is written through reference.origins (it was Admin only, 0153). Delete stays Admin's: residents point at origins.
--   4. attachments: an origin's media is seen with reference.origins Read and changed with Edit, as one more arm of each policy. Nothing
--      else reads it: every other reader filters on its own owner_type, and no public view lists 'group_origin'.
--   5. record_attachment() learns the owner type (a copy of 0553's body with one arm added).
--   6. video_uploads can carry an origin's upload (owner_kind 'group_origin' + origin_id), as 0322 did for reels.
--
-- Re-runnable. TO UNDO: restore the policies from 0153/0540/0529, delete the card_grants and card_features rows and the activity.

alter type public.attachment_owner_type add value if not exists 'group_origin';

-- ---------------------------------------------------------------------------
-- 2. The activity and the card
-- ---------------------------------------------------------------------------
select set_config('request.headers', json_build_object('x-shelter-id', (select id::text from shelters order by created_at, id limit 1))::text, true);
insert into permission_activities (key, kind, area, sort)
values ('reference.origins', 'level', 'settings', 111)
on conflict (key) do update set kind = excluded.kind, area = excluded.area;

insert into card_grants (card, activity, level)
values ('edit_origins', 'reference.origins', 2)
on conflict (card, activity) do update set level = excluded.level;

insert into card_features (card, feature_id)
select 'edit_origins', cf.feature_id from card_features cf where cf.card = 'edit_reference_types'
on conflict (card) do update set feature_id = excluded.feature_id;
select set_config('request.headers', '', true);

-- ---------------------------------------------------------------------------
-- 3. group_origins
-- ---------------------------------------------------------------------------
drop policy if exists group_origins_select_perm on public.group_origins;
create policy group_origins_select_perm on public.group_origins for select to authenticated
  using ((select has_permission('resident.register')) or (select has_permission('reference.origins', 'read')));
drop policy if exists group_origins_admin_insert on public.group_origins;
drop policy if exists group_origins_insert_perm on public.group_origins;
create policy group_origins_insert_perm on public.group_origins for insert to authenticated
  with check ((select has_permission('reference.origins')));
drop policy if exists group_origins_admin_update on public.group_origins;
drop policy if exists group_origins_update_perm on public.group_origins;
create policy group_origins_update_perm on public.group_origins for update to authenticated
  using ((select has_permission('reference.origins'))) with check ((select has_permission('reference.origins')));

-- ---------------------------------------------------------------------------
-- 4. attachments: one arm each (live text of 0540 and 0529, the 'group_origin' arm added)
-- ---------------------------------------------------------------------------
drop policy if exists attachments_select_perm on public.attachments;
create policy attachments_select_perm on public.attachments for select to authenticated
  using (
    case owner_type::text
      when 'bill_inbox' then (select has_permission('bills.all') or has_permission('bills.record')) and public.may_see_bill_card(owner_id)
      when 'resident' then (select case when lower(btrim(coalesce(attachments.sub_folder, ''), E' \t\r\n\f\v')) = 'medical'
             then has_permission('photos.resident_medical', 'read') else has_permission('resident.record', 'read') end)
      when 'blood_test' then (select has_permission('medical.blood_tests', 'read'))
      when 'procedure' then (select has_permission('medical.procedures', 'read'))
      when 'maintenance' then (select has_permission('maintenance.photos'))
      when 'project' then (select (has_permission('projects.photos') or has_permission('photos.approve')))
      when 'event' then (select (has_permission('events.run') or has_permission('photos.approve')))
      when 'group_origin' then (select has_permission('reference.origins', 'read'))
      when 'clinic_visit' then (select bill_owner_can(owner_type, false))
      when 'bill' then (select bill_owner_can(owner_type, false)) or (purpose = 'bill' and (select public.bill_names_openable_visit(owner_id)))
      else (select bill_owner_can(owner_type, false))
    end
  );

drop policy if exists attachments_update_perm on public.attachments;
create policy attachments_update_perm on public.attachments for update to authenticated
  using (
    case owner_type::text
      when 'bill_inbox' then (select has_permission('bills.all') or has_permission('bills.record')) and public.may_see_bill_card(owner_id) and public.bill_card_open(owner_id)
      when 'resident' then (select has_permission('photos.resident_manage'))
      when 'blood_test' then (select has_permission('medical.blood_tests'))
      when 'procedure' then (select has_permission('medical.procedures'))
      when 'maintenance' then (select has_permission('maintenance.photos'))
      when 'project' then (select (has_permission('projects.photos') or can_approve_photos()))
      when 'event' then (select (has_permission('events.run') or can_approve_photos()))
      when 'group_origin' then (select has_permission('reference.origins'))
      when 'clinic_visit' then (select bill_owner_can(owner_type, true))
      else (select bill_owner_can(owner_type, true))
    end
  )
  with check (
    case owner_type::text
      when 'bill_inbox' then (select has_permission('bills.all') or has_permission('bills.record')) and public.may_see_bill_card(owner_id)
      when 'resident' then (select has_permission('photos.resident_manage'))
      when 'blood_test' then (select has_permission('medical.blood_tests'))
      when 'procedure' then (select has_permission('medical.procedures'))
      when 'maintenance' then (select has_permission('maintenance.photos'))
      when 'project' then (select (has_permission('projects.photos') or can_approve_photos()))
      when 'event' then (select (has_permission('events.run') or can_approve_photos()))
      when 'group_origin' then (select has_permission('reference.origins'))
      when 'clinic_visit' then (select bill_owner_can(owner_type, true))
      else (select bill_owner_can(owner_type, true))
    end
  );

drop policy if exists attachments_delete_perm on public.attachments;
create policy attachments_delete_perm on public.attachments for delete to authenticated
  using (
    case owner_type::text
      when 'bill_inbox' then (select has_permission('bills.all') or has_permission('bills.record')) and public.may_see_bill_card(owner_id) and public.bill_card_open(owner_id)
      when 'resident' then (select has_permission('photos.resident_manage'))
      when 'blood_test' then (select has_permission('medical.blood_tests'))
      when 'procedure' then (select has_permission('medical.procedures'))
      when 'maintenance' then (select has_permission('maintenance.photos'))
      when 'project' then (select (has_permission('projects.photos') or can_approve_photos()))
      when 'event' then (select (has_permission('events.run') or can_approve_photos()))
      when 'group_origin' then (select has_permission('reference.origins'))
      when 'clinic_visit' then (select bill_owner_can(owner_type, true))
      else (select bill_owner_can(owner_type, true))
    end
  );

-- ---------------------------------------------------------------------------
-- 5. record_attachment(): 0553's body, plus the 'group_origin' arm and its existence check
-- ---------------------------------------------------------------------------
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
  if p_purpose is null or p_purpose not in ('bill', 'report', 'payment_slip') or (p_purpose = 'report' and p_owner_type <> 'clinic_visit') or (p_purpose = 'payment_slip' and p_owner_type::text not in ('bill', 'bill_remittance'))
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

-- ---------------------------------------------------------------------------
-- 6. video_uploads can carry an origin's upload
-- ---------------------------------------------------------------------------
alter table public.video_uploads add column if not exists origin_id uuid references public.group_origins (id) on delete cascade;
alter table public.video_uploads drop constraint if exists video_uploads_owner_kind_check;
alter table public.video_uploads add constraint video_uploads_owner_kind_check check (
  owner_kind in ('resident', 'reel', 'group_origin')
  and (owner_kind <> 'resident' or resident_id is not null)
  and (owner_kind <> 'group_origin' or origin_id is not null)
);
comment on column public.video_uploads.origin_id is 'The origin a group_origin upload belongs to (0609). Null for every other owner_kind.';

notify pgrst, 'reload schema';
