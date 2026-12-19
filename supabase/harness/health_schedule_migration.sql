-- NOTE (#wrtst t3): mentions shelter scoping but sets no request.jwt.claims with role=anon, so it proves nothing about anon (CLAUDE.md, Database migrations).
-- Harness for the draft health-schedule migration (supabase/harness/health_schedule_migration.sql.draft). Sends no JWT claims, so proves the calculation and the rows only, not shelter scoping.
begin;
-- consumer: src/lib/permissions/catalogue.ts, src/lib/permissions/cards.ts, src/lib/permissions/routes.ts
-- (write-time claim: the page stream for #bvsch, /management/health-schedule, is the reader of vaccination_due; see docs/decisions/2026-12-06-upcoming-health-report.md)
--
-- DRAFT, UNNUMBERED. Becomes the migration once translations-one-per-field has merged and check-migration-numbers.mjs names the number.
--
-- The schema half of the upcoming blood-test and vaccination report (#bvsch).
-- 1. The activity reports.health_schedule, Read/None (nothing on the page is ever done at Edit), management area.
-- 2. The card view_health_schedule: that read, plus exactly the reads the two views below depend on and nothing wider
--    (resident.record for the residents policy, medical.blood_tests, medical.immunizations). It does NOT include view_medical.
-- 3. vaccination_due: one view in public, security_invoker, over live residents. It exists because private.immunization_compliance
--    is unreachable from the app AND is an owner view that would bypass row security if exposed as it stands.
--    immunization_next_due (0124) has no status filter, so Deceased and Adopted residents would show; this view filters them.
--
-- Never given a mandatory vaccine is overdue (Lutan, 2026-12-05). A dosed type with no interval has no date and is neither overdue nor due:
-- it is returned with has_interval false so the page can decide (an open question, not decided here).
-- Nothing is given to any role and Admin gets nothing: who holds the card is an assignment in Who does what. Re-runnable.

-- card_grants and permission_activities are the SHARED catalogue and record_audit() stamps from the request's shelter header (0402);
-- a migration has no header, so stamp the audit rows with the first shelter for this transaction only (as 0456 does).
select set_config('request.headers', json_build_object('x-shelter-id', (select id::text from shelters order by created_at, id limit 1))::text, true);

insert into permission_activities (key, kind, area, sort)
values ('reports.health_schedule', 'readonly', 'management', 96)
on conflict (key) do update set kind = excluded.kind, area = excluded.area, sort = excluded.sort;

insert into card_grants (card, activity, level) values
  ('view_health_schedule', 'reports.health_schedule', 1),
  ('view_health_schedule', 'resident.record', 1),
  ('view_health_schedule', 'medical.blood_tests', 1),
  ('view_health_schedule', 'medical.immunizations', 1)
on conflict (card, activity) do update set level = excluded.level;

insert into card_features (card, feature_id)
select 'view_health_schedule', f.id from features f where f.key = 'medical_information'
on conflict (card) do update set feature_id = excluded.feature_id;

select set_config('request.headers', '', true);

drop view if exists public.vaccination_due;

create view public.vaccination_due
with (security_invoker = on)
as
select
  r.id as resident_id,
  r.name as resident_name,
  it.id as immunization_type_id,
  it.name as immunization_type_name,
  it.name_th as immunization_type_name_th,
  it.interval_months as interval_months,
  lr.last_administered as last_administered,
  case when lr.last_administered is not null and it.interval_months is not null
    then (lr.last_administered + (it.interval_months || ' months')::interval)::date
  end as next_due_date,
  (lr.last_administered is null) as never_given,
  (it.interval_months is not null) as has_interval,
  (
    lr.last_administered is null
    or (it.interval_months is not null
        and (lr.last_administered + (it.interval_months || ' months')::interval)::date < current_date)
  ) as is_overdue
from public.residents r
join public.resident_current_state s on s.resident_id = r.id
cross join public.immunization_types it
left join lateral (
  select max(ir.date_administered) as last_administered
  from public.immunization_records ir
  where ir.resident_id = r.id and ir.immunization_type_id = it.id and ir.archived_at is null
) lr on true
where s.current_status not in ('Deceased', 'Adopted')
  and (it.is_mandatory or lr.last_administered is not null);

comment on view public.vaccination_due is
  'One row per live resident and vaccine type that is mandatory or has been given. Never given a mandatory type = overdue. next_due_date is null where the type has no interval (has_interval false). Computed at query time.';

revoke all on public.vaccination_due from anon, authenticated, service_role;
grant select on public.vaccination_due to authenticated, service_role;

notify pgrst, 'reload schema';
do $$
declare ng int; comp int; dead int; badcal int; act text; gr int; feat int; nokey int;
begin
  select kind into act from public.permission_activities where key = 'reports.health_schedule';
  select count(*) into gr from public.card_grants where card = 'view_health_schedule';
  select count(*) into feat from public.card_features where card = 'view_health_schedule';
  select count(*) into ng from public.vaccination_due where never_given;
  select count(*) into comp from private.immunization_compliance;
  select count(*) into dead from public.vaccination_due v join private.resident_current_state s on s.resident_id = v.resident_id where s.current_status in ('Deceased','Adopted');
  select count(*) into badcal from public.vaccination_due where (never_given and (next_due_date is not null or not is_overdue)) or (not has_interval and next_due_date is not null);
  select count(*) into nokey from public.vaccination_due v join public.immunization_types t on t.id = v.immunization_type_id where not t.is_mandatory and v.never_given;
  if act is distinct from 'readonly' then raise exception 'activity kind %', act; end if;
  if gr <> 4 then raise exception 'grants %', gr; end if;
  if feat <> 1 then raise exception 'features %', feat; end if;
  if ng <> comp then raise exception 'never_given % differs from immunization_compliance %', ng, comp; end if;
  if dead <> 0 or badcal <> 0 or nokey <> 0 then raise exception 'dead % badcal % nonmandatory_never %', dead, badcal, nokey; end if;
  raise exception 'READING: never_given=% compliance=% total_rows=% dead=% bad=%', ng, comp, (select count(*) from public.vaccination_due), dead, badcal;
end $$;
rollback;
