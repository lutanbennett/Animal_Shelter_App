-- consumer: src/lib/holding/drain-held.ts, src/lib/holding/email-holding.ts, src/lib/holding/app-holding.ts, src/app/api/photos/pending/route.ts, src/lib/holding/held-list.ts, src/app/admin/held-files/page.tsx
--
-- #hldrs t3 + #rvhub t3 (held files list). A held file may now be a PHOTO WITH NO RESIDENT (held type 'pending_photo'): the one for a place, or saved for later
-- (no place). It names its enclosure in record_owner_id (null for no place; no foreign key, because an enclosure removed meanwhile must not block or lose the
-- file), the date taken in record_date and who took it in uploaded_by. record_folder stays null. Nothing about it is public: the drain makes a pending_photos row.
-- record_files_waiting() and the awaiting-documents view are NOT restated: a pending photo is not a record in either, so they answer 0 / nothing, as before.
-- held_files_list(): the Admin's list of what waits (what, for which record, who added it, when, when it expires, why the last try failed). Admin only through
-- is_admin(), as held_files_summary() (0561); no file contents, no platform file id. The table itself still has no login grant.
-- Re-runnable. TO UNDO, in a new file: restore 0586's two constraints and drop held_files_list().

alter table public.held_files drop constraint if exists held_files_record_owner_known;
alter table public.held_files add constraint held_files_record_owner_known check (
  record_owner_type is null or record_owner_type in ('clinic_visit', 'blood_test', 'procedure', 'maintenance_job', 'resident_photo', 'bill', 'bill_inbox', 'pending_photo'));

-- A record upload says which record; only a photo with no resident may name none (saved for later), and it always says the day it was taken.
alter table public.held_files drop constraint if exists held_files_record_has_owner;
alter table public.held_files add constraint held_files_record_has_owner check (
  (inbox = 'record') = (record_owner_type is not null)
  and (record_owner_type is null or record_owner_type = 'pending_photo' or record_owner_id is not null)
  and (record_owner_id is null or record_owner_type is not null)
  and (record_owner_type is distinct from 'pending_photo' or record_date is not null)
);
alter table public.held_files drop constraint if exists held_files_record_extras;
alter table public.held_files add constraint held_files_record_extras check (
  (record_folder is null or (record_owner_type = 'resident_photo' and length(record_folder) <= 40))
  and (record_phase is null or (record_owner_type = 'maintenance_job' and record_phase in ('before', 'after')))
  and (not record_profile or record_owner_type = 'resident_photo')
  and (record_owner_type is distinct from 'resident_photo' or (record_folder is not null and record_date is not null))
);

create or replace function public.held_files_list()
  returns table (id uuid, inbox text, owner_type text, owner_id uuid, owner_name text, file_name text, size_bytes bigint, uploaded_by uuid,
                 received_at timestamptz, expires_at timestamptz, last_error text)
  language sql stable security definer set search_path = public
as $$
  select f.id, f.inbox, f.record_owner_type, f.record_owner_id,
         case f.record_owner_type
           when 'pending_photo' then (select e.name from enclosures e where e.id = f.record_owner_id and e.shelter_id = f.shelter_id)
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

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.held_files_list() owner to rls_definer;
  end if;
end $$;

notify pgrst, 'reload schema';
