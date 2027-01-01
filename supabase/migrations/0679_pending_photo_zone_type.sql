-- consumer: src/app/api/photos/pending/route.ts, src/app/photos/approve/pending-actions.ts, src/lib/photos/pending.ts, src/lib/holding/email-holding.ts, src/lib/holding/drain-held.ts
--
-- #phzon t1 + #phtyp t1: a photo with no animal's name records a ZONE on its own, its TYPE (Shelter, Foster or Adoption) and whether it is a video.
-- docs/decisions/2026-12-31-pending-photo-zone-and-type.md.
--
--   zone_id     where it was taken when the filer knows the zone and not the enclosure. Read only when enclosure_id is null.
--   photo_type  the resident folder the photo goes in once the animal is picked. Every existing row is 'Shelter'. Medical is not offered.
--   media_kind  photo | video, as attachments has it (0229). A video never becomes a profile photo.
--   held_files  keeps the zone (record_zone_id, new) and the type (record_folder) of a photo held while Drive is disconnected (0587).
--               Whether it is a video is read off the held file's mime_type.
--
-- NONE OF THESE IS AN ACCESS INPUT: no policy reads them.
-- Additive and re-runnable. To undo, in a new file: restore 0218's pending_photo_candidates(), 0593's assign_pending_photo(), 0587's two
-- constraints and held_files_list(), then drop the four columns.

alter table public.pending_photos add column if not exists zone_id uuid references public.zones (id) on delete set null;
alter table public.pending_photos add column if not exists photo_type text not null default 'Shelter';
alter table public.pending_photos add column if not exists media_kind text not null default 'photo';
alter table public.pending_photos drop constraint if exists pending_photos_type_known;
alter table public.pending_photos add constraint pending_photos_type_known check (photo_type in ('Shelter', 'Foster', 'Adoption'));
alter table public.pending_photos drop constraint if exists pending_photos_media_kind_known;
alter table public.pending_photos add constraint pending_photos_media_kind_known check (media_kind in ('photo', 'video'));
create index if not exists pending_photos_zone_idx on public.pending_photos (zone_id) where zone_id is not null;

comment on column public.pending_photos.zone_id is
  'The zone it was taken in, when the filer did not know the enclosure (0679). Read only when enclosure_id is null. Not an access input: no policy reads it.';
comment on column public.pending_photos.photo_type is
  'Which resident folder it goes in when the animal is picked: Shelter, Foster or Adoption (0679). Not an access input: no policy reads it.';

-- Who was in the enclosure, or with no enclosure anywhere in the zone, when it was taken. A resident has one placement at any instant.
create or replace function public.pending_photo_candidates(p_pending_id uuid)
returns table (resident_id uuid, resident_code text, name text, species text, start_date timestamptz, end_date timestamptz)
language sql
stable
security invoker
set search_path = public
as $$
  select r.id, r.resident_code, r.name, r.species::text, h.start_date, h.end_date
    from pending_photos p
    join placement_history h
      on case when p.enclosure_id is not null then h.enclosure_id = p.enclosure_id else h.zone_id = p.zone_id end
     and h.start_date <= p.taken_at
     and (h.end_date is null or h.end_date > p.taken_at)
    join residents r on r.id = h.resident_id
   where p.id = p_pending_id
   order by r.name;
$$;
revoke all on function public.pending_photo_candidates(uuid) from public, anon;
grant execute on function public.pending_photo_candidates(uuid) to authenticated, service_role;

-- As 0593's, plus the row's own type and media kind.
create or replace function public.assign_pending_photo(p_pending_id uuid, p_assignments jsonb, p_approve boolean default true)
returns setof attachments
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_p pending_photos;
  v_item jsonb;
  v_resident uuid;
  v_file text;
  v_att attachments;
begin
  if not coalesce((select has_permission('photos.approve')), false) then
    raise exception 'You do not have permission to assign a photo';
  end if;

  select * into v_p from pending_photos where id = p_pending_id for update;
  if v_p.id is null then
    raise exception 'That photo is not waiting to be assigned';
  end if;

  if p_assignments is null or jsonb_typeof(p_assignments) <> 'array' or jsonb_array_length(p_assignments) = 0 then
    raise exception 'Choose at least one resident';
  end if;

  if (select count(distinct x ->> 'resident_id') from jsonb_array_elements(p_assignments) x)
     <> jsonb_array_length(p_assignments) then
    raise exception 'A resident can only be chosen once for a photo';
  end if;

  for v_item in select * from jsonb_array_elements(p_assignments) loop
    v_resident := (v_item ->> 'resident_id')::uuid;
    v_file := nullif(btrim(coalesce(v_item ->> 'drive_file_id', '')), '');
    if v_file is null then
      raise exception 'Each resident needs a file id';
    end if;
    if not exists (select 1 from residents where id = v_resident) then
      raise exception 'That resident does not exist';
    end if;

    -- Approved on save by attachments_approval_stamp (the caller can publish); uploaded_by keeps the credit.
    insert into attachments (owner_type, owner_id, sub_folder, drive_file_id, file_name, date_taken, uploaded_at, uploaded_by, media_kind)
    values ('resident', v_resident, v_p.photo_type, v_file, v_p.file_name, (v_p.taken_at at time zone shelter_time_zone())::date,
            v_p.uploaded_at, v_p.uploaded_by, v_p.media_kind)
    returning * into v_att;

    if not p_approve then
      update attachments set approved_at = null where id = v_att.id returning * into v_att;
    elsif v_p.media_kind = 'photo' then
      update residents set profile_photo_drive_file_id = v_file
       where id = v_resident and profile_photo_drive_file_id is null;
    end if;

    return next v_att;
  end loop;

  delete from pending_photos where id = p_pending_id;
  return;
end;
$function$;

-- A held photo with no resident keeps its zone and its type.
alter table public.held_files add column if not exists record_zone_id uuid;

alter table public.held_files drop constraint if exists held_files_record_extras;
alter table public.held_files add constraint held_files_record_extras check (
  (record_folder is null or (record_owner_type in ('resident_photo', 'pending_photo') and record_owner_type is not null and length(record_folder) <= 40))
  and (record_zone_id is null or (record_owner_type is not null and record_owner_type = 'pending_photo'))
  and (record_phase is null or (record_owner_type = 'maintenance_job' and record_phase in ('before', 'after')))
  and (not record_profile or record_owner_type = 'resident_photo')
  and (record_owner_type is distinct from 'resident_photo' or (record_folder is not null and record_date is not null))
);

-- As 0587's, naming the zone when that is all a held photo has.
create or replace function public.held_files_list()
  returns table (id uuid, inbox text, owner_type text, owner_id uuid, owner_name text, file_name text, size_bytes bigint, uploaded_by uuid,
                 received_at timestamptz, expires_at timestamptz, last_error text)
  language sql stable security definer set search_path = public
as $$
  select f.id, f.inbox, f.record_owner_type, f.record_owner_id,
         case f.record_owner_type
           when 'pending_photo' then coalesce(
             (select e.name from enclosures e where e.id = f.record_owner_id and e.shelter_id = f.shelter_id),
             (select z.name from zones z where z.id = f.record_zone_id and z.shelter_id = f.shelter_id))
           when 'resident_photo' then (select r.name from residents r where r.id = f.record_owner_id and r.shelter_id = f.shelter_id)
         end,
         f.file_name, f.size_bytes, f.uploaded_by, f.received_at,
         h.disconnected_since + interval '7 days', f.last_error
    from held_files f
    left join drive_holding h on h.shelter_id = f.shelter_id
   where is_admin() and f.shelter_id = current_shelter_id() and f.filed_at is null
   order by f.received_at
   limit 500;
$$;
revoke all on function public.held_files_list() from public, anon;
grant execute on function public.held_files_list() to authenticated, service_role;

notify pgrst, 'reload schema';
