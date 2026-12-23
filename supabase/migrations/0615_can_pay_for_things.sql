-- consumer: none (schema half of #whopd; bill_payees() and the screens are batch 2's whopd-app, see docs/decisions/2026-12-23-who-paid-schema.md)
-- #whopd t1: "Can pay for things" on sign-ins and contacts, and "I paid" on a photographed receipt that is waiting.
-- It chooses who is LISTED as a possible payer and grants nobody anything. Read only by bill_payees() (t2).
--   contacts.can_pay_for_things                 default false. Back-fill: current Foster carers, and anyone already named on a bill.
--   login_pay_settings (shelter_id, user_id)    one row per sign-in per shelter. Back-fill: on for a live staff sign-in with a Google
--                                               identity, on for anyone already named on a bill; a sign-in with NO Google identity
--                                               (machine/script login) is back-filled OFF. A login with no row reads as OFF.
--   bills_inbox.paid_by_taker                   "I paid": the person in bills_inbox.taken_by paid for it themselves. Default false.
-- Writes: contacts by its existing policies; login_pay_settings by has_permission('bills.all') / is_admin(). No role key anywhere.
-- Re-runnable. Undo, in a new file: drop table login_pay_settings; alter table contacts drop column can_pay_for_things;
--   alter table bills_inbox drop column paid_by_taker;

alter table public.contacts add column if not exists can_pay_for_things boolean not null default false;
comment on column public.contacts.can_pay_for_things is 'Listed as someone who can have paid for a bill (0613). Chooses who is listed; grants nothing.';

alter table public.bills_inbox add column if not exists paid_by_taker boolean not null default false;
comment on column public.bills_inbox.paid_by_taker is '"I paid" (0613): the person who took the photo (taken_by) paid for it with their own money.';

create table if not exists public.login_pay_settings (
  shelter_id uuid not null default public.current_shelter_id() references public.shelters (id),
  user_id uuid not null references auth.users (id) on delete cascade,
  can_pay_for_things boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (shelter_id, user_id)
);
comment on table public.login_pay_settings is 'Per sign-in, per shelter: listed as someone who can have paid for a bill (0613). Chooses who is listed; grants nothing.';

grant select, insert, update, delete on public.login_pay_settings to authenticated;
grant all on public.login_pay_settings to service_role;
alter table public.login_pay_settings enable row level security;
do $$
declare t text := 'login_pay_settings'; cmd text;
begin
  execute format('drop policy if exists %I on public.%I', t || '_perm', t);
  execute format('create policy %I on public.%I for all to authenticated using ((select has_permission(''bills.all'')) or (select is_admin())) with check ((select has_permission(''bills.all'')) or (select is_admin()))', t || '_perm', t);
  execute format('revoke all on public.%I from anon', t);
  execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  execute format('grant all on public.%I to service_role', t);
  foreach cmd in array array['select','update','delete'] loop
    execute format('drop policy if exists %I on public.%I', 'shelter_scope_' || cmd, t);
    execute format('create policy %I on public.%I as restrictive for %s to anon, authenticated using (public.is_trusted_caller() or shelter_id = public.current_shelter_id())', 'shelter_scope_' || cmd, t, cmd);
  end loop;
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    execute format('drop policy if exists definer_all on public.%I', t);
    execute format('create policy definer_all on public.%I for all to rls_definer using (true) with check (true)', t);
  end if;
end $$;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    drop policy if exists definer_all on public.login_pay_settings;
    create policy definer_all on public.login_pay_settings for all to rls_definer using (true) with check (true);
  end if;
end $$;

-- Back-fill. Only inserts rows that are missing, so a re-run never overwrites a person's own choice.
insert into public.login_pay_settings (shelter_id, user_id, can_pay_for_things)
select s.shelter_id, s.user_id,
       (s.live and exists (select 1 from auth.identities i where i.user_id = s.user_id and i.provider = 'google'))
       or exists (select 1 from public.bills b where b.shelter_id = s.shelter_id and b.paid_by_user_id = s.user_id)
  from (select u.shelter_id, u.user_id,
               bool_or(u.archived_at is null and (u.starts_on is null or u.starts_on <= current_date)
                       and (u.ends_on is null or u.ends_on >= current_date)) as live
          from public.user_roles u group by u.shelter_id, u.user_id) s
on conflict (shelter_id, user_id) do nothing;

-- Contacts: only turns ON (carers and anyone named on a bill); a re-run can switch such a contact back on if a person had switched it off.
update public.contacts c set can_pay_for_things = true
 where not c.can_pay_for_things
   and (exists (select 1 from public.placement_history ph where ph.carer_id = c.id and ph.placement_type = 'Foster' and ph.end_date is null)
        or exists (select 1 from public.bills b where b.paid_by_contact_id = c.id));

notify pgrst, 'reload schema';
