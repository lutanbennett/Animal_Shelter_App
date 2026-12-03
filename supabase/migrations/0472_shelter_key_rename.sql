-- consumer: src/app/platform/actions.ts, src/app/platform/ProductAdminPanel.tsx
--
-- #cvkey. A shelter that trials and stays kept the key `trial-1` for ever: the console could not change a key at all (and its
-- "cannot be changed afterwards" copy was never a rule: shelters.key has no trigger, see 0466). Docs: docs/decisions/2026-12-03-shelter-key-rename.md.
--   1. product_admin_set_shelter_key(shelter, key): rename at any time (also mends a typo like #sndbt's `trail-1`).
--   2. product_admin_convert_trial(shelter, new_key default null): convert may rename in the SAME transaction. The 1-argument 0454 body is replaced.
--   3. NUMBERING (the question this had to answer). trial_make_sandpit() (0469) took max(trial-<n>)+1 over the keys that exist. That counted
--      a retired/archived trial (the row stays) but NOT a renamed one: rename the highest trial-N and the next sandpit was handed N again.
--      CHOSEN: a sequence, trial_sandpit_seq, that only goes up, so a number is never handed out twice however a key is renamed.
--      It is seeded from the highest trial-<n> now present, and the maker still skips any number whose key exists (a hand-typed trial-9).
-- Re-runnable. TO UNDO: re-apply 0469's trial_make_sandpit() and 0454's convert body, drop product_admin_set_shelter_key and the sequence.

create sequence if not exists public.trial_sandpit_seq;

do $$
declare v_max int;
begin
  select coalesce(max((substring(key from '^trial-([0-9]+)$'))::int), 0) into v_max from public.shelters where key ~ '^trial-[0-9]+$';
  if v_max >= 1 then
    perform setval('public.trial_sandpit_seq', greatest(v_max, (select last_value from public.trial_sandpit_seq)));
  end if;
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    grant usage, select, update on sequence public.trial_sandpit_seq to rls_definer;
  end if;
end $$;

create or replace function public.trial_make_sandpit()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare v_n int; v_id uuid; v_hdr text;
begin
  if not public.is_product_admin() then raise exception 'product admin only' using errcode = '42501'; end if;
  if (select auth.jwt() ->> 'aal') is distinct from 'aal2' then raise exception 'second step (aal2) required' using errcode = '42501'; end if;
  -- 0472: never reuse a number (a sequence), and skip one whose key is taken by hand.
  loop
    v_n := nextval('public.trial_sandpit_seq');
    exit when not exists (select 1 from public.shelters where key = 'trial-' || v_n);
  end loop;
  v_id := public.product_admin_create_shelter('trial-' || v_n, 'Sample Shelter ' || v_n);
  perform public.product_admin_create_shelter_admin_role(v_id);
  perform public.seed_shelter_defaults(v_id);
  v_hdr := current_setting('request.headers', true);
  perform set_config('request.headers', json_build_object('x-shelter-id', v_id::text)::text, true);
  update public.shelters
     set is_trial = true, trial_started_at = null, trial_ends_at = null,
         display_name = 'Sample Shelter ' || v_n, short_name = 'Sample ' || v_n
   where id = v_id;
  perform set_config('request.headers', coalesce(v_hdr, ''), true);
  return v_id;
end;
$$;
revoke all on function public.trial_make_sandpit() from public, anon, authenticated;

create or replace function public.product_admin_set_shelter_key(p_shelter uuid, p_key text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_hdr text; v_old text;
begin
  if not public.is_product_admin() then raise exception 'product admin only' using errcode = '42501'; end if;
  if (select auth.jwt() ->> 'aal') is distinct from 'aal2' then raise exception 'second step (aal2) required' using errcode = '42501'; end if;
  p_key := btrim(coalesce(p_key, ''));
  if p_key !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(p_key) > 40 then
    raise exception 'a key is lowercase letters, digits and single hyphens, up to 40 characters' using errcode = '22023';
  end if;
  select key into v_old from public.shelters where id = p_shelter;
  if not found then raise exception 'no such shelter' using errcode = '22023'; end if;
  if v_old = p_key then return; end if;
  -- 'lanna' is the one key code reads by value (the fallback credentials, 0466 header): neither renamed away nor taken.
  if v_old = 'lanna' or p_key = 'lanna' then raise exception 'the key lanna is reserved' using errcode = '22023'; end if;
  if exists (select 1 from public.shelters where key = p_key) then raise exception 'that key is already used' using errcode = '23505'; end if;
  v_hdr := current_setting('request.headers', true);
  perform set_config('request.headers', json_build_object('x-shelter-id', p_shelter::text)::text, true);
  update public.shelters set key = p_key where id = p_shelter;
  perform set_config('request.headers', coalesce(v_hdr, ''), true);
end;
$$;

drop function if exists public.product_admin_convert_trial(uuid);
create or replace function public.product_admin_convert_trial(p_shelter uuid, p_new_key text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare v_new uuid; v_domain text; v_hdr text;
begin
  if not public.is_product_admin() then raise exception 'product admin only' using errcode = '42501'; end if;
  if (select auth.jwt() ->> 'aal') is distinct from 'aal2' then raise exception 'second step (aal2) required' using errcode = '42501'; end if;
  if not exists (select 1 from public.shelters where id = p_shelter) then raise exception 'no such shelter' using errcode = '22023'; end if;
  if not (select is_trial from public.shelters where id = p_shelter) then raise exception 'this shelter is not a trial' using errcode = '22023'; end if;
  if (select archived_at from public.shelters where id = p_shelter) is not null then raise exception 'an archived shelter cannot be converted' using errcode = '22023'; end if;

  v_hdr := current_setting('request.headers', true);
  perform set_config('request.headers', json_build_object('x-shelter-id', p_shelter::text)::text, true);
  select substring(h.host from '^trial-[a-z0-9-]+\.(.+)$') into v_domain
    from public.shelter_hosts h where h.shelter_id = p_shelter and h.host ~ '^trial-[a-z0-9-]+\.'
   order by h.is_primary desc, h.created_at limit 1;
  perform set_config('request.headers', coalesce(v_hdr, ''), true);

  -- 0472: the same transaction renames it, so a bad or taken key stops the whole conversion.
  if p_new_key is not null and btrim(p_new_key) <> '' then
    perform public.product_admin_set_shelter_key(p_shelter, p_new_key);
  end if;
  perform public.product_admin_set_shelter_trial(p_shelter, false, null);
  v_new := public.trial_make_sandpit();
  if v_domain is not null then
    perform public.product_admin_map_host(v_new, (select key from public.shelters where id = v_new) || '.' || v_domain);
    perform public.product_admin_set_host_attach(v_new, (select key from public.shelters where id = v_new) || '.' || v_domain, true);
  end if;
  return v_new;
end;
$$;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.trial_make_sandpit() owner to rls_definer;
    alter function public.product_admin_set_shelter_key(uuid, text) owner to rls_definer;
    alter function public.product_admin_convert_trial(uuid, text) owner to rls_definer;
  end if;
end $$;

revoke all on function public.product_admin_set_shelter_key(uuid, text), public.product_admin_convert_trial(uuid, text) from public, anon;
grant execute on function public.product_admin_set_shelter_key(uuid, text), public.product_admin_convert_trial(uuid, text) to authenticated, service_role;

-- The sequence is only ever advanced by trial_make_sandpit() (a definer); the grant satisfies check-migration-grants, and the worst a caller could do is skip numbers.
grant usage, select on sequence public.trial_sandpit_seq to authenticated, service_role;
