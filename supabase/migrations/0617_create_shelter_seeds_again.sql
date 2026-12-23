-- consumer: src/app/platform/actions.ts
--
-- #shrgr. Creating a shelter seeds its defaults again. 0419 added the seed_shelter_defaults call to product_admin_create_shelter;
-- 0421 rebuilt the function from 0414's body and dropped it, and 0437 and 0502 carried that forward, so a new shelter arrived empty.
-- This is 0502's body, verbatim, plus the one call (seed_shelter_defaults is idempotent and scopes its own request header; the
-- trial paths that already call it afterwards are unaffected). Card/Admin checks unchanged. Decision: docs/decisions/2026-12-23-create-shelter-seeds-again.md.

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
  perform public.seed_shelter_defaults(v_id);
  return v_id;
end;
$$;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.product_admin_create_shelter(text, text) owner to rls_definer;
  end if;
end $$;
