-- consumer: src/lib/tags/shelter-addresses.ts, src/app/platform/actions.ts
--
-- #hredr. Every shelter gets <key>.<platform domain> when it is created, that is what its tags carry, and a host a shelter has EVER held
-- is refused to every other shelter. Reasoning: docs/decisions/2026-12-07-shelter-subdomain-day-one.md.
--
-- 1. shelter_host_holds: one row per host ever held. host is the PRIMARY KEY, so the refusal is the database's and cannot lose a race.
--    It has no foreign key on purpose: a deleted shelter's host stays refused. The one transfer allowed is trial sandpit to trial sandpit
--    (product_admin_retire_trial, 0454, hands a sandpit's address to the next; a sandpit's data is invented).
-- 2. platform_shelter_domain(): which domain THIS database mints under, read from the app addresses it has held (the ones wrangler.jsonc
--    configures). A database holding none (a fresh one) answers null and mints nothing.
-- 3. product_admin_create_shelter (0437) mints the host in the same transaction; map_host (0414) is a no-op for a host the shelter already
--    has; unmap_host (0421) refuses to remove a live shelter's platform address.
-- 4. A shelter's own address takes the primary mark from a platform address (0428's trigger).
-- 5. Backfill: existing hosts are recorded as held, and every shelter gets its platform host.
-- Re-runnable. TO UNDO: re-apply 0437's create, 0414's map_host, 0421's unmap_host, 0428's trigger function; drop trigger
-- shelter_hosts_hold, functions shelter_hosts_hold() and platform_shelter_domain(), table shelter_host_holds.

create table if not exists public.shelter_host_holds (
  host          text primary key,
  held_by       uuid not null,
  first_held_at timestamptz not null default now()
);
alter table public.shelter_host_holds enable row level security;
revoke all on public.shelter_host_holds from public, anon, authenticated;
grant select on public.shelter_host_holds to service_role;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    grant select, insert, update on public.shelter_host_holds to rls_definer;
    drop policy if exists definer_all on public.shelter_host_holds;
    create policy definer_all on public.shelter_host_holds for all to rls_definer using (true) with check (true);
  end if;
end $$;

insert into public.shelter_host_holds (host, held_by, first_held_at)
select host, shelter_id, created_at from public.shelter_hosts where shelter_id is not null
on conflict (host) do nothing;

create or replace function public.platform_shelter_domain() returns text
language sql stable security invoker set search_path = '' as $$
  select case
    when exists (select 1 from public.shelter_host_holds where host = 'uat.lannacare.org') then 'cooperjaidee-uat.lannacare.org'
    when exists (select 1 from public.shelter_host_holds where host = 'test.lannacare.org') then 'cooperjaidee-test.lannacare.org'
    when exists (select 1 from public.shelter_host_holds where host = 'lannacareforanimals.org') then 'cooperjaidee.org'
  end
$$;
revoke all on function public.platform_shelter_domain() from public, anon, authenticated;
grant execute on function public.platform_shelter_domain() to service_role;

create or replace function public.shelter_hosts_hold() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_holder uuid; v_name text; v_holder_trial boolean; v_new_trial boolean; v_hdr text;
begin
  if new.shelter_id is null then return new; end if;
  insert into public.shelter_host_holds (host, held_by) values (new.host, new.shelter_id) on conflict (host) do nothing;
  select held_by into v_holder from public.shelter_host_holds where host = new.host;
  if v_holder = new.shelter_id then return new; end if;

  -- 0392's scope policies read the header, so each shelter is read scoped to itself (as 0454 does).
  v_hdr := current_setting('request.headers', true);
  perform set_config('request.headers', json_build_object('x-shelter-id', v_holder::text)::text, true);
  select name, is_trial into v_name, v_holder_trial from public.shelters where id = v_holder;
  perform set_config('request.headers', json_build_object('x-shelter-id', new.shelter_id::text)::text, true);
  select is_trial into v_new_trial from public.shelters where id = new.shelter_id;
  perform set_config('request.headers', coalesce(v_hdr, ''), true);

  if v_holder_trial and v_new_trial then
    update public.shelter_host_holds set held_by = new.shelter_id where host = new.host;
    return new;
  end if;
  -- SH001: the message is the first holder's name alone; the console puts it in a sentence.
  raise exception '%', coalesce(v_name, 'a shelter that has since been removed') using errcode = 'SH001';
end;
$$;
revoke all on function public.shelter_hosts_hold() from public, anon, authenticated;

drop trigger if exists shelter_hosts_hold on public.shelter_hosts;
create trigger shelter_hosts_hold before insert or update of host, shelter_id on public.shelter_hosts
  for each row execute function public.shelter_hosts_hold();

create or replace function public.shelter_hosts_first_is_primary() returns trigger
language plpgsql set search_path = public, pg_temp as $$
declare v_suffix text;
begin
  if new.shelter_id is null or new.is_primary then return new; end if;
  if not exists (select 1 from public.shelter_hosts x where x.shelter_id = new.shelter_id and x.is_primary) then
    new.is_primary := true;
    return new;
  end if;
  -- A shelter's own address replaces the platform one it was born with as THE website.
  v_suffix := '.' || public.platform_shelter_domain();
  if v_suffix is not null and right(new.host, length(v_suffix)) <> v_suffix
     and exists (select 1 from public.shelter_hosts x
                  where x.shelter_id = new.shelter_id and x.is_primary and right(x.host, length(v_suffix)) = v_suffix) then
    update public.shelter_hosts set is_primary = false where shelter_id = new.shelter_id and is_primary;
    new.is_primary := true;
  end if;
  return new;
end;
$$;

create or replace function public.product_admin_create_shelter(p_key text, p_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare v_id uuid; v_domain text; v_hdr text;
begin
  if not public.is_product_admin() then raise exception 'product admin only' using errcode = '42501'; end if;
  if (select auth.jwt() ->> 'aal') is distinct from 'aal2' then raise exception 'second step (aal2) required' using errcode = '42501'; end if;
  p_key := lower(btrim(coalesce(p_key, '')));
  p_name := btrim(coalesce(p_name, ''));
  -- 63 is the longest DNS label: the key becomes one.
  if p_key !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(p_key) > 63 then raise exception 'invalid shelter key' using errcode = '22023'; end if;
  if p_name = '' then raise exception 'shelter name required' using errcode = '22023'; end if;
  if length(p_name) > 120 then raise exception 'shelter name too long (120 characters)' using errcode = '22023'; end if;
  if exists (select 1 from public.shelters where key = p_key) then raise exception 'shelter key already exists' using errcode = '23505'; end if;
  insert into public.shelters (key, name, display_name, short_name) values (p_key, p_name, p_name, left(p_name, 60)) returning id into v_id;
  v_domain := public.platform_shelter_domain();
  if v_domain is not null then
    v_hdr := current_setting('request.headers', true);
    perform set_config('request.headers', json_build_object('x-shelter-id', v_id::text)::text, true);
    -- Marked to attach, except on the test database, where proof shelters would pile up on the test Worker at every deploy.
    insert into public.shelter_hosts (host, shelter_id, attach_to_worker)
    values (p_key || '.' || v_domain, v_id, v_domain <> 'cooperjaidee-test.lannacare.org');
    perform set_config('request.headers', coalesce(v_hdr, ''), true);
  end if;
  return v_id;
end;
$$;

create or replace function public.product_admin_map_host(p_shelter uuid, p_host text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_host text; v_hdr text; v_has boolean;
begin
  if not public.is_product_admin() then raise exception 'product admin only' using errcode = '42501'; end if;
  if (select auth.jwt() ->> 'aal') is distinct from 'aal2' then raise exception 'second step (aal2) required' using errcode = '42501'; end if;
  if not exists (select 1 from public.shelters where id = p_shelter) then raise exception 'no such shelter' using errcode = '22023'; end if;
  v_host := public.normalise_request_host(p_host);
  if v_host is null or v_host ~ '[[:space:]:]' then raise exception 'invalid host' using errcode = '22023'; end if;
  v_hdr := current_setting('request.headers', true);
  perform set_config('request.headers', json_build_object('x-shelter-id', p_shelter::text)::text, true);
  select exists (select 1 from public.shelter_hosts where host = v_host and shelter_id = p_shelter) into v_has;
  -- Already this shelter's (a new shelter is born with its platform address): nothing to do.
  if not v_has then
    insert into public.shelter_hosts (host, shelter_id) values (v_host, p_shelter);
  end if;
  perform set_config('request.headers', coalesce(v_hdr, ''), true);
end;
$$;

create or replace function public.product_admin_unmap_host(p_host text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_host text; v_hdr text; v_ids uuid[]; v_id uuid; v_suffix text; v_trial boolean; v_there boolean;
begin
  if not public.is_product_admin() then raise exception 'product admin only' using errcode = '42501'; end if;
  if (select auth.jwt() ->> 'aal') is distinct from 'aal2' then raise exception 'second step (aal2) required' using errcode = '42501'; end if;
  v_host := public.normalise_request_host(p_host);
  v_suffix := '.' || public.platform_shelter_domain();
  v_hdr := current_setting('request.headers', true);
  select array_agg(s0.id order by s0.created_at, s0.key) into v_ids from public.shelters s0;
  foreach v_id in array coalesce(v_ids, '{}'::uuid[])
  loop
    perform set_config('request.headers', json_build_object('x-shelter-id', v_id::text)::text, true);
    select exists (select 1 from public.shelter_hosts where host = v_host and shelter_id = v_id) into v_there;
    if v_there then
      select is_trial into v_trial from public.shelters where id = v_id;
      -- SH002: tags are printed with it, so a live shelter keeps it. A trial sandpit's may go.
      if not v_trial and v_suffix is not null and right(v_host, length(v_suffix)) = v_suffix then
        raise exception 'a shelter keeps its platform address' using errcode = 'SH002';
      end if;
      delete from public.shelter_hosts where host = v_host and shelter_id = v_id;
      perform set_config('request.headers', coalesce(v_hdr, ''), true);
      return;
    end if;
  end loop;
  perform set_config('request.headers', coalesce(v_hdr, ''), true);
  raise exception 'no shelter host by that name' using errcode = '22023';
end;
$$;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    grant execute on function public.platform_shelter_domain() to rls_definer;
    alter function public.shelter_hosts_hold() owner to rls_definer;
    alter function public.product_admin_create_shelter(text, text) owner to rls_definer;
    alter function public.product_admin_map_host(uuid, text) owner to rls_definer;
    alter function public.product_admin_unmap_host(text) owner to rls_definer;
  end if;
end $$;

-- Backfill. A shelter whose <key> host is already somebody's is left alone (the conflict is silent on shelter_hosts and the hold stands).
-- On the test database only a shelter that already has a real address is marked to attach.
insert into public.shelter_hosts (host, shelter_id, attach_to_worker)
select s.key || '.' || d.domain, s.id,
       s.archived_at is null and (
         d.domain <> 'cooperjaidee-test.lannacare.org'
         or exists (select 1 from public.shelter_hosts h where h.shelter_id = s.id and h.host !~ '(\.invalid|\.example\.org)$'))
  from public.shelters s
 cross join (select public.platform_shelter_domain() as domain) d
 where d.domain is not null and length(s.key) <= 63
   and not exists (select 1 from public.shelter_host_holds o where o.host = s.key || '.' || d.domain)
   and not exists (select 1 from public.shelter_hosts h where h.host = s.key || '.' || d.domain)
on conflict (host) do nothing;
