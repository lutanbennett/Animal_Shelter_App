-- consumer: src/app/residents/[id]/adoption-updates/actions.ts, src/app/residents/[id]/[section]/sections/adoption-updates.tsx, src/app/residents/[id]/adoption-updates/AdoptionUpdateForm.tsx
--
-- #pgfix t9, t10, t13, agreed by Lutan in the page reviews of 2026-12-31
-- (docs/page-checks/adoption-updates.md, adoption-updates-new.md). Every check is a card activity; no role is read.
--
-- t13: "came in by" is no longer asked, so channel may be empty. The CHECK from 0483 still limits a value that is given.
-- t10: whoever reads a resident's record (resident.record at read, what View residents holds) reads its adoption updates.
--      Writing them still asks resident.adoption_news, unchanged.
-- t9:  resident.adoption_news may delete a photo that came with an adoption update (deleting the update needs it). Any other
--      photo still asks photos.resident_manage. The photo is looked up inside the caller's own shelter.
--
-- Re-runnable. To undo: restore 0349's delete_resident_photo and 0264's adoption_updates_select_perm, set read_activity back.

alter table public.adoption_updates alter column channel drop not null;

alter policy "adoption_updates_select_perm" on public.adoption_updates
  using (((select has_permission('resident.adoption_news'::text, 'read'::text))
       or (select has_permission('resident.record'::text, 'read'::text))));

-- The # tags in the staff note follow the note itself, or the reader sees the words without the links.
update public.resident_note_sources
   set read_activity = 'resident.record'
 where source_table = 'adoption_updates' and source_column = 'note';

create or replace function public.delete_resident_photo(p_attachment_id uuid)
returns text
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_owner_id uuid;
  v_drive_file_id text;
  v_update_id uuid;
  v_was_profile boolean;
  v_fallback text;
begin
  if not coalesce((select has_permission('photos.resident_manage')), false)
     and not coalesce((select has_permission('resident.adoption_news')), false) then
    raise exception 'photo.remove_not_allowed' using errcode = '42501';
  end if;

  select owner_id, drive_file_id, adoption_update_id into v_owner_id, v_drive_file_id, v_update_id
  from attachments
  where id = p_attachment_id and owner_type = 'resident'
    and (is_trusted_caller() or shelter_id = current_shelter_id());

  if v_owner_id is null then
    raise exception 'photo.not_found' using errcode = '22023';
  end if;

  -- Adoption news alone reaches only the pictures that came with an update.
  if v_update_id is null and not coalesce((select has_permission('photos.resident_manage')), false) then
    raise exception 'photo.remove_not_allowed' using errcode = '42501';
  end if;

  select (profile_photo_drive_file_id = v_drive_file_id) into v_was_profile
  from residents where id = v_owner_id;

  delete from attachments where id = p_attachment_id;

  if v_was_profile then
    -- Same three tests as set_resident_profile_photo(): not Medical, a picture, approved for the public site. Newest first.
    select drive_file_id into v_fallback
    from attachments
    where owner_type = 'resident' and owner_id = v_owner_id
      and lower(btrim(coalesce(sub_folder, ''), E' \t\r\n\f\v')) <> 'medical'
      and coalesce(media_kind, 'photo') = 'photo'
      and coalesce(file_name, '') !~* '[.](mp4|mov|m4v|webm|mkv|avi|3gp|mpg|mpeg|wmv)[[:space:]]*$'
      and approval = 'public_ok'
    order by uploaded_at desc
    limit 1;

    update residents set profile_photo_drive_file_id = v_fallback where id = v_owner_id;
  end if;

  return v_drive_file_id;
end;
$function$;

notify pgrst, 'reload schema';
