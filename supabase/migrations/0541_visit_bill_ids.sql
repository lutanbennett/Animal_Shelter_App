-- consumer: src/lib/bills/photos.ts
-- #bphfl t7, second half of 0540: the visit page must learn WHICH bills name the visit without reading bill_lines (bills.all).
-- Returns only bill ids (no figures), only for a caller holding the activity that opens a visit, only for the caller's shelter,
-- and never a voided bill. Same gate as bill_names_openable_visit() (0540). Re-runnable.
create or replace function public.visit_bill_ids(p_visit uuid)
  returns setof uuid language sql stable security definer set search_path = public
as $$
  select distinct b.id from bills b
  join bill_lines bl on bl.bill_id = b.id
  join clinic_visits v on v.id = bl.clinic_visit_id and v.shelter_id = b.shelter_id
  where bl.clinic_visit_id = p_visit and b.voided_at is null and b.shelter_id = current_shelter_id()
    and coalesce((select has_permission('medical.visits', 'read')), false);
$$;
revoke all on function public.visit_bill_ids(uuid) from public, anon;
grant execute on function public.visit_bill_ids(uuid) to authenticated, service_role;
notify pgrst, 'reload schema';

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.visit_bill_ids(uuid) owner to rls_definer;
  end if;
end $$;
