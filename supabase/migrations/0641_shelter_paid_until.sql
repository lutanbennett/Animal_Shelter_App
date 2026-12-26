-- consumer: none yet (#pdunt t2, next batch: src/app/platform/page.tsx, ProductAdminPanel.tsx, actions.ts)
-- #pdunt t1, schema half. A paid-until date per shelter, for CooperJaidee's own console. It DOES NOTHING: no policy, function or page
-- reads it to grant, deny, limit or send. Decision: docs/decisions/2026-12-26-paid-until-schema.md.
--
--   public.shelter_paid_until (shelter_id pk, paid_until date, updated_at)   a TABLE OF ITS OWN, not a column on shelters: a shelter's own
--       login can read its own shelters row (trial_ends_at is readable that way), and this date must not be. RLS on, NO policy, all table
--       grants revoked from anon/authenticated, so only the two definer functions below can touch it. Blank = no row.
--   public.product_admin_shelter_paid_until()               product administrator: (shelter_id, paid_until) for every shelter that has one.
--   public.product_admin_set_shelter_paid_until(shelter, date)   product administrator at aal2 (as 0451/0589): set or change; a null date clears.
-- Functions of their own, NOT a widening of product_admin_shelters() (restated a dozen times; a restatement silently undoes the later ones; as 0589).
-- Re-runnable. TO UNDO: drop both functions, drop table public.shelter_paid_until.

create table if not exists public.shelter_paid_until (
  shelter_id uuid primary key references public.shelters(id) on delete cascade,
  paid_until date not null,
  updated_at timestamptz not null default now()
);
alter table public.shelter_paid_until enable row level security;
revoke all on table public.shelter_paid_until from public, anon, authenticated;
grant select, insert, update, delete on public.shelter_paid_until to service_role;

create or replace function public.product_admin_shelter_paid_until()
returns table (shelter_id uuid, paid_until date)
language sql stable security definer set search_path = ''
as $$
  select p.shelter_id, p.paid_until from public.shelter_paid_until p
   where coalesce((select public.is_product_admin()), false) order by p.shelter_id;
$$;

create or replace function public.product_admin_set_shelter_paid_until(p_shelter uuid, p_paid_until date)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_product_admin() then raise exception 'product admin only' using errcode = '42501'; end if;
  if (select auth.jwt() ->> 'aal') is distinct from 'aal2' then raise exception 'second step (aal2) required' using errcode = '42501'; end if;
  if not exists (select 1 from public.shelters where id = p_shelter) then raise exception 'no such shelter' using errcode = '22023'; end if;
  if p_paid_until is null then
    delete from public.shelter_paid_until where shelter_id = p_shelter;
  else
    insert into public.shelter_paid_until (shelter_id, paid_until) values (p_shelter, p_paid_until)
      on conflict (shelter_id) do update set paid_until = excluded.paid_until, updated_at = now();
  end if;
end;
$$;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    grant select, insert, update, delete on public.shelter_paid_until to rls_definer;
    drop policy if exists definer_all on public.shelter_paid_until;
    create policy definer_all on public.shelter_paid_until for all to rls_definer using (true) with check (true);
    alter function public.product_admin_shelter_paid_until() owner to rls_definer;
    alter function public.product_admin_set_shelter_paid_until(uuid, date) owner to rls_definer;
  end if;
end $$;
revoke all on function public.product_admin_shelter_paid_until() from public, anon;
grant execute on function public.product_admin_shelter_paid_until() to authenticated, service_role;
revoke all on function public.product_admin_set_shelter_paid_until(uuid, date) from public, anon;
grant execute on function public.product_admin_set_shelter_paid_until(uuid, date) to authenticated, service_role;

notify pgrst, 'reload schema';
