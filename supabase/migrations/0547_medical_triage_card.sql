-- consumer: src/app/medical/triage/page.tsx, src/app/medical/triage/actions.ts, src/app/api/medical/email/route.ts, src/lib/permissions/cards.ts, src/lib/permissions/catalogue.ts
--
-- #mdocs t3: the medical@ queue. docs/decisions/2026-12-16-medical-triage.md.
--   medical.triage   new activity, new card medical_triage, held by NO role (who holds it is the Director's call, #mdocs t2).
--   The card carries what filing needs, so the queue writes through the same tables and policies a person does:
--   blood tests, procedures, visit reports (medical.visits edit) and receipts for review (bills.record, never a bill).
--   medical_inbox          its Admin-only policy (0545) becomes a card policy (Admin passes has_permission).
--   medical_email_refusals mail to medical@ that could not be filed. Its own table, so bills staff never see it.
-- String literals carry no semicolon and no double dash (check-migration-grants.mjs). Re-runnable.

select set_config('request.headers', json_build_object('x-shelter-id', (select id::text from shelters order by created_at, id limit 1))::text, true);

insert into permission_activities (key, kind, area, sort)
values ('medical.triage', 'yesno', 'medical', 106)
on conflict (key) do update set kind = excluded.kind, area = excluded.area, sort = excluded.sort;

insert into card_grants (card, activity, level) values
  ('medical_triage', 'medical.triage', 2),
  ('medical_triage', 'medical.blood_tests', 2),
  ('medical_triage', 'medical.procedures', 2),
  ('medical_triage', 'medical.visits', 2),
  ('medical_triage', 'bills.record', 2),
  ('medical_triage', 'resident.record', 1),
  ('medical_triage', 'clinics.list', 1),
  ('medical_triage', 'visit.book', 2)
on conflict (card, activity) do update set level = excluded.level;

insert into card_features (card, feature_id)
select 'medical_triage', f.id from features f where f.key = 'medical_information'
on conflict (card) do nothing;

select set_config('request.headers', '', true);

drop policy if exists medical_inbox_admin on public.medical_inbox;
drop policy if exists medical_inbox_triage on public.medical_inbox;
create policy medical_inbox_triage on public.medical_inbox for all to authenticated
  using ((select has_permission('medical.triage')) and shelter_id = public.current_shelter_id())
  with check ((select has_permission('medical.triage')) and shelter_id = public.current_shelter_id());

create table if not exists public.medical_email_refusals (
  id uuid primary key default gen_random_uuid(),
  shelter_id uuid not null default public.current_shelter_id() references public.shelters (id),
  received_at timestamptz not null default now(),
  email_from text check (email_from is null or length(email_from) <= 320),
  email_to text check (email_to is null or length(email_to) <= 320),
  email_subject text check (email_subject is null or length(email_subject) <= 500),
  size_bytes bigint,
  reason text not null check (length(reason) <= 1000),
  dismissed_at timestamptz
);
create index if not exists medical_email_refusals_shelter_idx on public.medical_email_refusals (shelter_id, received_at desc);

alter table public.medical_email_refusals enable row level security;
revoke all on public.medical_email_refusals from anon, authenticated, service_role;
grant select, update on public.medical_email_refusals to authenticated;
grant all on public.medical_email_refusals to service_role;

drop policy if exists medical_email_refusals_select on public.medical_email_refusals;
create policy medical_email_refusals_select on public.medical_email_refusals for select to authenticated
  using ((select has_permission('medical.triage')) and shelter_id = public.current_shelter_id());
drop policy if exists medical_email_refusals_update on public.medical_email_refusals;
create policy medical_email_refusals_update on public.medical_email_refusals for update to authenticated
  using ((select has_permission('medical.triage')) and shelter_id = public.current_shelter_id())
  with check ((select has_permission('medical.triage')) and shelter_id = public.current_shelter_id());

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    drop policy if exists definer_all on public.medical_email_refusals;
    create policy definer_all on public.medical_email_refusals for all to rls_definer using (true) with check (true);
  end if;
end $$;

notify pgrst, 'reload schema';
