-- consumer: src/app/platform/actions.ts
--
-- #sndpt (docs/decisions/2026-11-30-trial-sandpit-retire.md). Corrects 0453: product_admin_retire_trial and product_admin_convert_trial
-- READ the trial shelter's addresses before scoping the call to that shelter. Called from the console, the request names no shelter (or
-- another one), so 0392's shelter_scope policies hid every shelter_hosts row from the read: retire archived the sandpit and made the fresh
-- one but moved NO address, and convert found no trial address to copy. Found by pressing Retire on dev in a real browser; 0453's harness
-- ran as the database owner, where no policy applies, and is now run as an authenticated login.
-- The only change in each body: request.headers is set to the trial shelter before its rows are read (and restored after).
-- Re-runnable. TO UNDO: re-apply 0453's two function bodies.

create or replace function public.product_admin_retire_trial(p_shelter uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare v_new uuid; v_hdr text; v_hosts text[]; v_attach boolean[]; i int;
begin
  if not public.is_product_admin() then raise exception 'product admin only' using errcode = '42501'; end if;
  if (select auth.jwt() ->> 'aal') is distinct from 'aal2' then raise exception 'second step (aal2) required' using errcode = '42501'; end if;
  if not exists (select 1 from public.shelters where id = p_shelter) then raise exception 'no such shelter' using errcode = '22023'; end if;
  if not (select is_trial from public.shelters where id = p_shelter) then raise exception 'only a trial sandpit can be retired' using errcode = '22023'; end if;
  if (select archived_at from public.shelters where id = p_shelter) is not null then raise exception 'this sandpit is already retired' using errcode = '22023'; end if;

  -- 0454: read the sandpit's addresses SCOPED TO IT, before anything else changes the request header. The primary first, so the
  -- new shelter's first row is marked primary by 0428's trigger.
  v_hdr := current_setting('request.headers', true);
  perform set_config('request.headers', json_build_object('x-shelter-id', p_shelter::text)::text, true);
  select coalesce(array_agg(host order by is_primary desc, created_at), '{}'), coalesce(array_agg(attach_to_worker order by is_primary desc, created_at), '{}')
    into v_hosts, v_attach from public.shelter_hosts where shelter_id = p_shelter;
  perform set_config('request.headers', coalesce(v_hdr, ''), true);

  v_new := public.trial_make_sandpit();
  for i in 1 .. coalesce(array_length(v_hosts, 1), 0) loop
    perform set_config('request.headers', json_build_object('x-shelter-id', p_shelter::text)::text, true);
    delete from public.shelter_hosts where host = v_hosts[i] and shelter_id = p_shelter;
    if not found then raise exception 'could not move % from the sandpit', v_hosts[i]; end if;
    perform set_config('request.headers', json_build_object('x-shelter-id', v_new::text)::text, true);
    insert into public.shelter_hosts (host, shelter_id, attach_to_worker) values (v_hosts[i], v_new, v_attach[i]);
  end loop;
  perform set_config('request.headers', coalesce(v_hdr, ''), true);
  -- 0428: touches archived_at and nothing else. is_trial stays true on the retired row: it WAS a sandpit, and the notice skips archived shelters.
  perform public.product_admin_set_shelter_archived(p_shelter, true);
  return v_new;
end;
$$;
create or replace function public.product_admin_convert_trial(p_shelter uuid)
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

  -- 0454: read the trial's address scoped to it.
  v_hdr := current_setting('request.headers', true);
  perform set_config('request.headers', json_build_object('x-shelter-id', p_shelter::text)::text, true);
  select substring(h.host from '^trial-[a-z0-9-]+\.(.+)$') into v_domain
    from public.shelter_hosts h where h.shelter_id = p_shelter and h.host ~ '^trial-[a-z0-9-]+\.'
   order by h.is_primary desc, h.created_at limit 1;
  perform set_config('request.headers', coalesce(v_hdr, ''), true);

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
    alter function public.product_admin_retire_trial(uuid) owner to rls_definer;
    alter function public.product_admin_convert_trial(uuid) owner to rls_definer;
  end if;
end $$;

revoke all on function public.product_admin_retire_trial(uuid), public.product_admin_convert_trial(uuid) from public, anon;
grant execute on function public.product_admin_retire_trial(uuid), public.product_admin_convert_trial(uuid) to authenticated, service_role;
