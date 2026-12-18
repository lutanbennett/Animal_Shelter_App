-- consumer: none
-- #rqoth t6. A stored request to join a SECOND shelter, one row per (login, shelter). Spec: docs/decisions/2026-12-18-second-shelter-request-shape.md.
-- Service role only, by the spec: the app reads and writes it from server actions that take the user from auth.getUser() and the shelter
-- from actingShelterId(). No policy or grant gives anon or authenticated anything, so no card and no role name is involved.
-- No policy at all on purpose (a policy would be inert without a grant, and an unrecognised one fails check-hard-coded-security). A later
-- grant must come with a has_permission() policy. pending = declined_at is null. Re-runnable. TO UNDO: drop table public.shelter_access_requests.
create table if not exists public.shelter_access_requests (
  user_id      uuid not null references auth.users(id) on delete cascade,
  shelter_id   uuid not null references public.shelters(id),
  requested_at timestamptz not null default now(),
  declined_at  timestamptz,
  declined_by  uuid references auth.users(id) on delete set null,
  primary key (user_id, shelter_id)
);
create index if not exists shelter_access_requests_shelter_idx on public.shelter_access_requests (shelter_id) where declined_at is null;
alter table public.shelter_access_requests enable row level security;
revoke all on public.shelter_access_requests from public, anon, authenticated;
grant select, insert, update, delete on public.shelter_access_requests to service_role;
drop policy if exists shelter_scope on public.shelter_access_requests;
comment on table public.shelter_access_requests is 'A login that already holds a role elsewhere asking to join this shelter. Pending when declined_at is null. Service role only.';

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    grant select, insert, update, delete on public.shelter_access_requests to rls_definer;
    drop policy if exists definer_all on public.shelter_access_requests;
    create policy definer_all on public.shelter_access_requests for all to rls_definer using (true) with check (true);
  end if;
end $$;
