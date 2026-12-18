-- consumer: src/lib/holding/email-holding.ts, src/lib/holding/app-holding.ts, src/lib/holding/drain-held.ts, src/app/clinic-visits/[id]/page.tsx
--
-- #emhld t7 + t13. A held file now knows what it completes:
--   t7:  a doctor's report page held for a clinic visit: record_owner_type/_id (the visit), record_date (the report's date), record_note (its caption).
--        The drain files it into the resident's Drive folder and makes the report attachment, as the live route does.
--   t13: a receipt photographed on a maintenance job: maintenance_id, so the Bills inbox card the drain makes carries the job.
-- A record page can SHOW that files are waiting for it through record_files_waiting(): a number only, for a login whose card may read that record
-- (has_permission('medical.visits', 'read'), what bill_owner_can('clinic_visit', false) asks for the visit's own pages); held_files itself still has no grant for any login.
-- Re-runnable. TO UNDO, in a new file: drop the function and the six columns.

alter table public.held_files add column if not exists maintenance_id uuid references public.maintenance (id) on delete set null;
alter table public.held_files add column if not exists record_owner_type text;
alter table public.held_files add column if not exists record_owner_id uuid;
alter table public.held_files add column if not exists record_date date;
alter table public.held_files add column if not exists record_note text;
alter table public.held_files drop constraint if exists held_files_record_note_len;
alter table public.held_files add constraint held_files_record_note_len check (record_note is null or length(record_note) <= 500);
alter table public.held_files drop constraint if exists held_files_record_owner_known;
alter table public.held_files add constraint held_files_record_owner_known check (record_owner_type is null or record_owner_type = 'clinic_visit');
-- A record upload says which record; nothing else does.
alter table public.held_files drop constraint if exists held_files_record_has_owner;
alter table public.held_files add constraint held_files_record_has_owner check (
  (inbox = 'record') = (record_owner_type is not null and record_owner_id is not null)
  and (record_owner_type is null) = (record_owner_id is null)
);
-- A job rides only with a bill.
alter table public.held_files drop constraint if exists held_files_job_only_on_bills;
alter table public.held_files add constraint held_files_job_only_on_bills check (maintenance_id is null or inbox = 'bills');
create index if not exists held_files_record_idx on public.held_files (shelter_id, record_owner_type, record_owner_id) where filed_at is null and record_owner_id is not null;

-- How many files wait for one record. Security definer (the table has no login grant), so the gate is here: the same read check the record's own
-- attachments ask, and the shelter being served. Admin passes through has_permission() as everywhere.
create or replace function public.record_files_waiting(p_owner_type text, p_owner_id uuid)
  returns int language sql stable security definer set search_path = public
as $$
  select case when p_owner_type = 'clinic_visit' and coalesce((select has_permission('medical.visits', 'read')), false)
    then (select count(*)::int from held_files f
           where f.shelter_id = current_shelter_id() and f.record_owner_type = p_owner_type and f.record_owner_id = p_owner_id and f.filed_at is null)
    else 0 end;
$$;
revoke all on function public.record_files_waiting(text, uuid) from public, anon;
grant execute on function public.record_files_waiting(text, uuid) to authenticated, service_role;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.record_files_waiting(text, uuid) owner to rls_definer;
  end if;
end $$;

notify pgrst, 'reload schema';
