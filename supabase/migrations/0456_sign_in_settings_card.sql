-- consumer: src/lib/permissions/catalogue.ts, src/lib/permissions/cards.ts, src/lib/permissions/routes.ts, src/app/admin/sign-in-buttons/page.tsx, src/app/admin/sign-in-buttons/actions.ts, src/app/platform/actions.ts
--
-- #prvpk APP HALF: a shelter picks its own sign-in buttons. Spec: docs/decisions/2026-11-30-shelter-sign-in-providers-schema.md;
-- this half: docs/decisions/2026-11-30-shelter-picks-its-sign-in-buttons.md.
--
-- 1. THE ACTIVITY shelter.sign_in_providers (yes/no) and THE CARD sign_in_settings ("Sign-in buttons"), holding it and nothing else.
--    Equal to src/lib/permissions/cards.ts cell for cell (scripts/check-card-grants.mjs fails when they differ).
--    WHAT THE CARD APPLIES: the save on Settings → Sign-in buttons. shelters is readable and writable by the service role alone (0382), so
--    the write is a server action that asks can(perms, 'shelter.sign_in_providers') and writes the serving shelter's one column through
--    createAdminClient (recorded in docs/hard-coded-security-registry.json serviceRoleSites). No policy is added: a policy here would let a
--    card holder write every column of shelters. NOBODY IS GIVEN THE CARD; Lutan assigns cards. Admin needs nothing (outside the card system).
--
-- 2. product_admin_set_shelter_sign_in_providers(p_shelter, p_providers): the way back from outside for a shelter that has hidden the
--    button its own people use. Same shape and shelter-header handling as product_admin_set_shelter_site (0436): product administrator +
--    aal2 only. null puts the shelter back to every button; the column's own check (0455) refuses {} and unknown names.
--
-- Additive and re-runnable. To undo: drop the function; delete the card_features and card_grants rows for sign_in_settings, then the
-- permission_activities row shelter.sign_in_providers (any role_cards / role_permissions rows for them first).

-- ---------------------------------------------------------------------------
-- 1. The activity, the card and the feature it is filed under (Who does what's, else staff tasks)
-- ---------------------------------------------------------------------------
-- card_grants and permission_activities are the SHARED catalogue (no shelter_id), and record_audit() stamps an audit row from the
-- request's shelter header since 0402; a migration has no header, so the insert would fail NOT NULL. Stamp the audit rows with the
-- first shelter (the one every catalogue row predates), for this transaction only. This is the first catalogue insert since 0402.
select set_config('request.headers', json_build_object('x-shelter-id', (select id::text from shelters order by created_at, id limit 1))::text, true);

insert into permission_activities (key, kind, area, sort)
values ('shelter.sign_in_providers', 'yesno', 'settings', 94)
on conflict (key) do update set kind = excluded.kind, area = excluded.area, sort = excluded.sort;

insert into card_grants (card, activity, level)
values ('sign_in_settings', 'shelter.sign_in_providers', 2)
on conflict (card, activity) do update set level = excluded.level;

insert into card_features (card, feature_id)
select 'sign_in_settings', coalesce(
  (select cf.feature_id from card_features cf where cf.card = 'who_does_what'),
  (select f.id from features f where f.key = 'staff_tasks_assistant'))
where coalesce(
  (select cf.feature_id from card_features cf where cf.card = 'who_does_what'),
  (select f.id from features f where f.key = 'staff_tasks_assistant')) is not null
on conflict (card) do nothing;

select set_config('request.headers', '', true);

-- ---------------------------------------------------------------------------
-- 2. The product administrator's way back
-- ---------------------------------------------------------------------------
create or replace function public.product_admin_set_shelter_sign_in_providers(p_shelter uuid, p_providers text[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_hdr text;
begin
  if not public.is_product_admin() then raise exception 'product admin only' using errcode = '42501'; end if;
  if (select auth.jwt() ->> 'aal') is distinct from 'aal2' then raise exception 'second step (aal2) required' using errcode = '42501'; end if;
  if p_providers is not null and (cardinality(p_providers) < 1 or array_position(p_providers, null) is not null
      or not (p_providers <@ array['google', 'azure']::text[])) then
    raise exception 'providers must be null, or one or more of google, azure' using errcode = '22023';
  end if;
  if not exists (select 1 from public.shelters where id = p_shelter) then raise exception 'no such shelter' using errcode = '22023'; end if;
  v_hdr := current_setting('request.headers', true);
  perform set_config('request.headers', json_build_object('x-shelter-id', p_shelter::text)::text, true);
  update public.shelters set sign_in_providers = p_providers where id = p_shelter;
  perform set_config('request.headers', coalesce(v_hdr, ''), true);
end;
$$;

revoke all on function public.product_admin_set_shelter_sign_in_providers(uuid, text[]) from public, anon;
grant execute on function public.product_admin_set_shelter_sign_in_providers(uuid, text[]) to authenticated, service_role;

-- Owned by rls_definer, not postgres (BYPASSRLS): it reads and writes public.shelters only and sets the shelter header itself,
-- product_admin_set_shelter_site's shape, which 0440 moved the same way. The tenancy-migrations check asks for it in this file.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.product_admin_set_shelter_sign_in_providers(uuid, text[]) owner to rls_definer;
  end if;
end $$;
