-- consumer: src/lib/bills/photos.ts, src/app/clinic-visits/[id]/page.tsx
-- #bphfl t7. Lutan, 2026-12-15, option (a) "Pages, not figures": a login that can open a vet visit may open the INVOICE PAGES of
-- bills whose lines name that visit, and sees none of the bill's figures and no other bill.
-- Mechanism: one arm on attachments_select_perm (0529's text, one 'bill' arm added) answered by bill_names_openable_visit().
-- bills and bill_lines keep their bills.all policies untouched, so no figure is readable. The file fetch (can_see_drive_file,
-- security invoker) reads attachments under this same policy, so it follows with no change. The per-shelter restrictive policy
-- still applies to the attachments row. No role named; Admin is decided by has_permission() as ever. Re-runnable.
create or replace function public.bill_names_openable_visit(p_bill uuid)
  returns boolean language sql stable security definer set search_path = public
as $$
  select coalesce((select has_permission('medical.visits', 'read')), false)
    and exists (
      select 1 from bills b
      join bill_lines bl on bl.bill_id = b.id
      join clinic_visits v on v.id = bl.clinic_visit_id and v.shelter_id = b.shelter_id
      where b.id = p_bill and b.voided_at is null and b.shelter_id = current_shelter_id()
    );
$$;
revoke all on function public.bill_names_openable_visit(uuid) from public, anon;
grant execute on function public.bill_names_openable_visit(uuid) to authenticated, service_role;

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
      when 'bill' then (select bill_owner_can(owner_type, false)) or (purpose = 'bill' and (select public.bill_names_openable_visit(owner_id)))
      else (select bill_owner_can(owner_type, false))
    end
  );
notify pgrst, 'reload schema';

-- Owned like the other security definer functions (check-tenancy-migrations rule 2): postgres has BYPASSRLS on Supabase.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.bill_names_openable_visit(uuid) owner to rls_definer;
  end if;
end $$;
