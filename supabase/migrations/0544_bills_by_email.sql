-- consumer: src/app/api/bills/email/route.ts, src/app/bills/page.tsx, worker/index.mjs
--
-- #vmail t3: a vet (or any supplier) emails an invoice to bills.<shelter key>@cooperjaidee.org and it lands in the Bills inbox.
-- docs/decisions/2026-12-15-bills-by-email.md.
--   bills_inbox.taken_by   may now be null: a card that arrived by email was taken by no login. A card from the app still always has one
--                          (the default auth.uid() is unchanged, and the check below makes "no person" legal ONLY for an email card).
--   bills_inbox.source / email_from / email_subject / email_received_at   where a card came from. Never decides access.
--   bills_email_refusals   mail addressed to a shelter's bills address that could NOT be filed, and why. Read by bills.all holders (Bills page).
-- Re-runnable. To undo, in a new file: drop table bills_email_refusals; drop the four columns and the check; set taken_by not null.

alter table public.bills_inbox alter column taken_by drop not null;
alter table public.bills_inbox add column if not exists source text not null default 'app';
alter table public.bills_inbox add column if not exists email_from text check (email_from is null or length(email_from) <= 320);
alter table public.bills_inbox add column if not exists email_subject text check (email_subject is null or length(email_subject) <= 500);
alter table public.bills_inbox add column if not exists email_received_at timestamptz;
alter table public.bills_inbox drop constraint if exists bills_inbox_source_check;
alter table public.bills_inbox add constraint bills_inbox_source_check check (source in ('app', 'email'));
alter table public.bills_inbox drop constraint if exists bills_inbox_taker_check;
alter table public.bills_inbox add constraint bills_inbox_taker_check check (taken_by is not null or source = 'email');

create table if not exists public.bills_email_refusals (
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
create index if not exists bills_email_refusals_shelter_idx on public.bills_email_refusals (shelter_id, received_at desc);

alter table public.bills_email_refusals enable row level security;
revoke all on public.bills_email_refusals from anon, authenticated, service_role;
grant select, update on public.bills_email_refusals to authenticated;
grant all on public.bills_email_refusals to service_role;

-- The shelter test rides inside the card test (one policy per command), so a holder of bills.all sees only the acting shelter's rows.
drop policy if exists bills_email_refusals_select on public.bills_email_refusals;
create policy bills_email_refusals_select on public.bills_email_refusals for select to authenticated
  using ((select has_permission('bills.all')) and shelter_id = public.current_shelter_id());
drop policy if exists bills_email_refusals_update on public.bills_email_refusals;
create policy bills_email_refusals_update on public.bills_email_refusals for update to authenticated
  using ((select has_permission('bills.all')) and shelter_id = public.current_shelter_id())
  with check ((select has_permission('bills.all')) and shelter_id = public.current_shelter_id());

-- One message, one card per attachment: "<Message-ID>#<n>". A second delivery of the same message (Cloudflare retries, a resend) finds its cards
-- already there and adds nothing (the #obvst.t2 rule: creation is idempotent).
alter table public.bills_inbox add column if not exists email_message_id text check (email_message_id is null or length(email_message_id) <= 1000);
create unique index if not exists bills_inbox_email_message_idx on public.bills_inbox (shelter_id, email_message_id) where email_message_id is not null;

-- The policy for the rls_definer owner role every RLS table carries (0375).
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    drop policy if exists definer_all on public.bills_email_refusals;
    create policy definer_all on public.bills_email_refusals for all to rls_definer using (true) with check (true);
  end if;
end $$;
