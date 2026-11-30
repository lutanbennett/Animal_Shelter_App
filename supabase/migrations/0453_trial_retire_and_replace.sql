-- consumer: src/app/platform/actions.ts, src/app/platform/ProductAdminPanel.tsx
--
-- #sndpt, third part (docs/decisions/2026-11-30-trial-sandpit-retire.md). Two console presses, each ONE transaction:
--
--   product_admin_retire_trial(shelter)   a finished sandpit is ARCHIVED (0428: archived_at only; nothing deleted) and a FRESH
--                                         trial shelter takes its place, holding the same web address(es). Lutan, 2026-11-30,
--                                         answer (a): retire, never reuse, so no audit_log guard is ever opened.
--   product_admin_convert_trial(shelter)  the trial becomes a live shelter (the flag is cleared, as "Stop the trial" did) AND a
--                                         replacement trial shelter is created with the next trial-N address, in the same
--                                         sitting. Answer (c).
--
-- Both return the new shelter's id. The new shelter is what the console's own presses would make: the shelter (next free
-- trial-<n> key, "Trial <n>"), its Admin role, the default set (seed_shelter_defaults), flagged is_trial with no end date yet.
-- They CALL the existing product-admin functions rather than repeat them, so each step keeps its own checks, and the gate is the
-- same: product administrator at aal2 (0419). Nothing here reads is_trial to grant or deny anything; it only says which shelters
-- are sandpits (the first half's rule). The sample set is seeded afterwards by scripts/trial-sample.mjs, a command, as before.
--
-- RETIRE MOVES THE ADDRESSES, it does not make new ones: trial-1.<domain> keeps answering, now for the fresh shelter, with its
-- attach_to_worker flag and primary mark unchanged, so no Cloudflare step is needed. The archived shelter keeps every row it had,
-- including its Drive and calendar wiring and audit_log; it is unreachable because it has no address and is archived.
-- CONVERT makes ONE new address, trial-<n>.<the domain the converting shelter's trial address used>, marked attach_to_worker; the
-- console then attaches it at once when CLOUDFLARE_WORKERS_DOMAIN_TOKEN is set, and otherwise the next deploy does. If the
-- converting shelter has no trial-shaped address the replacement is made without one, and the console says so.
--
-- Additive and re-runnable. TO UNDO: drop function public.product_admin_retire_trial(uuid); drop function public.product_admin_convert_trial(uuid);
-- drop function public.trial_make_sandpit().

-- Shared by both presses: shelter + Admin role + defaults + the flag. Not granted to anyone; called only from the two below,
-- after their own checks (and each function it calls checks product administrator and aal2 again).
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
  -- The next free sandpit key, counting archived shelters too, so a retired trial-3's key is never handed out again.
  select coalesce(max((substring(key from '^trial-([0-9]+)$'))::int), 0) + 1 into v_n from public.shelters where key ~ '^trial-[0-9]+$';
  v_id := public.product_admin_create_shelter('trial-' || v_n, 'Trial ' || v_n);
  perform public.product_admin_create_shelter_admin_role(v_id);
  perform public.seed_shelter_defaults(v_id);
  v_hdr := current_setting('request.headers', true);
  perform set_config('request.headers', json_build_object('x-shelter-id', v_id::text)::text, true);
  update public.shelters set is_trial = true, trial_started_at = null, trial_ends_at = null where id = v_id;
  perform set_config('request.headers', coalesce(v_hdr, ''), true);
  return v_id;
end;
$$;
revoke all on function public.trial_make_sandpit() from public, anon, authenticated;

create or replace function public.product_admin_retire_trial(p_shelter uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare v_new uuid; v_hdr text; h record;
begin
  if not public.is_product_admin() then raise exception 'product admin only' using errcode = '42501'; end if;
  if (select auth.jwt() ->> 'aal') is distinct from 'aal2' then raise exception 'second step (aal2) required' using errcode = '42501'; end if;
  if not exists (select 1 from public.shelters where id = p_shelter) then raise exception 'no such shelter' using errcode = '22023'; end if;
  if not (select is_trial from public.shelters where id = p_shelter) then raise exception 'only a trial sandpit can be retired' using errcode = '22023'; end if;
  if (select archived_at from public.shelters where id = p_shelter) is not null then raise exception 'this sandpit is already retired' using errcode = '22023'; end if;

  v_new := public.trial_make_sandpit();
  v_hdr := current_setting('request.headers', true);
  -- Move each address: the primary first, so the new shelter's first row is marked primary by 0428's trigger, then the rest.
  for h in select host, attach_to_worker, is_primary from public.shelter_hosts where shelter_id = p_shelter order by is_primary desc, created_at loop
    perform set_config('request.headers', json_build_object('x-shelter-id', p_shelter::text)::text, true);
    delete from public.shelter_hosts where host = h.host and shelter_id = p_shelter;
    perform set_config('request.headers', json_build_object('x-shelter-id', v_new::text)::text, true);
    insert into public.shelter_hosts (host, shelter_id, attach_to_worker) values (h.host, v_new, h.attach_to_worker);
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
declare v_new uuid; v_domain text;
begin
  if not public.is_product_admin() then raise exception 'product admin only' using errcode = '42501'; end if;
  if (select auth.jwt() ->> 'aal') is distinct from 'aal2' then raise exception 'second step (aal2) required' using errcode = '42501'; end if;
  if not exists (select 1 from public.shelters where id = p_shelter) then raise exception 'no such shelter' using errcode = '22023'; end if;
  if not (select is_trial from public.shelters where id = p_shelter) then raise exception 'this shelter is not a trial' using errcode = '22023'; end if;
  if (select archived_at from public.shelters where id = p_shelter) is not null then raise exception 'an archived shelter cannot be converted' using errcode = '22023'; end if;

  select substring(h.host from '^trial-[a-z0-9-]+\.(.+)$') into v_domain
    from public.shelter_hosts h where h.shelter_id = p_shelter and h.host ~ '^trial-[a-z0-9-]+\.'
   order by h.is_primary desc, h.created_at limit 1;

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
    alter function public.product_admin_retire_trial(uuid) owner to rls_definer;
    alter function public.product_admin_convert_trial(uuid) owner to rls_definer;
  end if;
end $$;

revoke all on function public.product_admin_retire_trial(uuid), public.product_admin_convert_trial(uuid) from public, anon;
grant execute on function public.product_admin_retire_trial(uuid), public.product_admin_convert_trial(uuid) to authenticated, service_role;
