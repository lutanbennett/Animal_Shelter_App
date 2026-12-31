-- consumer: src/app/management/health-schedule/page.tsx
-- #hsvax t1: the Health schedule showed no vaccinations to a login holding only its card. vaccination_due is security_invoker
-- and joined immunization_types, which only reference.types Read opens (0155, because the table carries cost).
-- The view now reads the names through picker_immunization_types (0155): no cost, and rows for medical.immunizations Read
-- (which view_health_schedule already grants) or reference.types Read. No policy, grant or card changes.
-- Same columns as 0600, so create or replace keeps the owner and grants. security_invoker must be restated. Re-runnable.

create or replace view public.vaccination_due with (security_invoker=on) as
select r.id as resident_id,
  r.name as resident_name,
  it.id as immunization_type_id,
  it.name as immunization_type_name,
  it.interval_months,
  lr.last_administered,
  case when lr.last_administered is not null and it.interval_months is not null
    then (lr.last_administered + (it.interval_months || ' months')::interval)::date
  end as next_due_date,
  (lr.last_administered is null) as never_given,
  (it.interval_months is not null) as has_interval,
  (
    lr.last_administered is null
    or (it.interval_months is not null
        and (lr.last_administered + (it.interval_months || ' months')::interval)::date < shelter_today())
  ) as is_overdue,
  private.labels_keep(jsonb_build_object('immunization_type_name', (it.labels -> 'name'))) as labels
from public.residents r
join public.resident_current_state s on s.resident_id = r.id
cross join public.picker_immunization_types it
left join lateral (
  select max(ir.date_administered) as last_administered
  from public.immunization_records ir
  where ir.resident_id = r.id and ir.immunization_type_id = it.id and ir.archived_at is null
) lr on true
where s.current_status not in ('Deceased', 'Adopted')
  and (it.is_mandatory or lr.last_administered is not null);

grant select on public.vaccination_due to authenticated, service_role;

notify pgrst, 'reload schema';
