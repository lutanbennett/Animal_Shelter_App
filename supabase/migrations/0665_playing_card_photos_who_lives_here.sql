-- consumer: src/app/enclosures/playing-cards/page.tsx
-- Corrects 0664's playing_card_photos(): it asked for current_status = 'Resident', which leaves out an animal that is Unassigned, Hospitalised,
-- Fostered or in Outreach. The page lists by public_resident_cards.status, where all of those are 'Resident' and only Adopted and Deceased are not.
-- It now asks that view, so the photos and the list cannot disagree. Found by comparing the page before and after. Nothing else changed. Re-runnable.
create or replace function public.playing_card_photos()
  returns table (owner_id uuid, drive_file_id text, sub_folder text, media_kind text, file_name text, approval text)
  language sql stable security definer set search_path = public
as $$
  select a.owner_id, a.drive_file_id, a.sub_folder, a.media_kind, a.file_name, a.approval
    from attachments a
   where (select has_permission('facility.signage_print', 'read'))
     and (select has_permission('resident.record', 'read'))
     and a.shelter_id = (select current_shelter_id())
     and a.owner_type = 'resident'
     and a.owner_id in (select c.id from public_resident_cards c where c.status = 'Resident')
     and a.approval = 'public_ok'
     and coalesce(a.media_kind, 'photo') = 'photo'
     and lower(btrim(coalesce(a.sub_folder, ''), E' \t\r\n\f\u000b')) <> 'medical'
     -- A file also filed as medical is out, whatever its other row says.
     and not exists (select 1 from attachments m where m.drive_file_id = a.drive_file_id and m.owner_type = 'resident'
                      and m.owner_id = a.owner_id and lower(btrim(coalesce(m.sub_folder, ''), E' \t\r\n\f\u000b')) = 'medical')
   order by a.uploaded_at desc, a.id;
$$;

revoke all on function public.playing_card_photos() from public, anon;
grant execute on function public.playing_card_photos() to authenticated, service_role;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.playing_card_photos() owner to rls_definer;
  end if;
end $$;

notify pgrst, 'reload schema';
