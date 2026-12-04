-- consumer: src/app/management/translations/actions.ts, src/app/management/translations/page.tsx, src/app/platform/content/actions.ts, src/lib/site/product-content.ts, src/lib/permissions/cards.ts, src/lib/permissions/catalogue.ts
--
-- #ptxlq, APP HALF. Spec: docs/decisions/2026-12-04-product-translation-schema.md; this half: docs/decisions/2026-12-04-product-translation-app.md.
--
-- 1. THE ACTIVITY translations.product (yes/no) and THE CARD approve_product_translations ("Approve product site translations"), holding it and
--    translations.view. The interpreter's card (#intpl): approving the Thai of words every shelter's public site shows is not a shelter manager's
--    translations.manage. It grants nothing on a shelter's own translation rows. NOBODY IS GIVEN THE CARD; Lutan assigns cards. Admin needs nothing
--    (outside the card system). Equal to src/lib/permissions/cards.ts cell for cell (scripts/check-card-grants.mjs fails when they differ).
--
-- 2. approve_platform_translation(p_id, p_text) and clear_platform_translation(p_id): the approve press for a platform row. 0476 made a platform
--    row READABLE by any signed-in login but writable by a product administrator only, so the Translations screen's direct update cannot approve
--    it. These two ask has_permission('translations.product') and touch rows with table_name = 'platform_content' and nothing else. They stay
--    owned by postgres on purpose: owned by rls_definer they would be bound by the shelter_scope_update policy, whose null-shelter arm is for a
--    product administrator, and would refuse the very card holder they exist for (scripts/lib/tenancy-catalogue.mjs says so).
--
-- 3. product_admin_platform_translation_status(): a product administrator's read of each platform line's queue state, for the console, which
--    is outside the card system and so cannot read the translations table through the card policies. Read only.
--
-- 4. product_admin_set_platform_content ignores `th` from here on (retiring platform_content.th, step 1). The column and the view's column stay,
--    unused: dropping them is a LATER migration, after this release is live. An insert writes '' to it (it is NOT NULL); an update leaves it alone.
--
-- Additive and re-runnable. To undo: restore 0441's product_admin_set_platform_content; drop the three functions; delete the card_features and
-- card_grants rows for approve_product_translations, then the permission_activities row translations.product (any role_cards / role_permissions first).

-- ---------------------------------------------------------------------------
-- 1. The activity, the card and the feature it is filed under (the same one as the translations card)
-- ---------------------------------------------------------------------------
-- card_grants and permission_activities are the SHARED catalogue (no shelter_id) and record_audit() stamps an audit row from the request's
-- shelter header since 0402; a migration has none, so name the first shelter for this transaction only (0456's shape).
select set_config('request.headers', json_build_object('x-shelter-id', (select id::text from shelters order by created_at, id limit 1))::text, true);

insert into permission_activities (key, kind, area, sort)
values ('translations.product', 'yesno', 'management', 95)
on conflict (key) do update set kind = excluded.kind, area = excluded.area, sort = excluded.sort;

insert into card_grants (card, activity, level) values
  ('approve_product_translations', 'translations.view',    2),
  ('approve_product_translations', 'translations.product', 2)
on conflict (card, activity) do update set level = excluded.level;

insert into card_features (card, feature_id)
select 'approve_product_translations', cf.feature_id from card_features cf where cf.card = 'translations'
on conflict (card) do update set feature_id = excluded.feature_id;

select set_config('request.headers', '', true);

-- ---------------------------------------------------------------------------
-- 2. The approve press for a platform row
-- ---------------------------------------------------------------------------
create or replace function public.approve_platform_translation(p_id uuid, p_text text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare n integer;
begin
  if not (select public.has_permission('translations.product')) then
    raise exception 'translations.product required' using errcode = '42501';
  end if;
  if nullif(btrim(p_text), '') is null then
    raise exception 'the translation text is required' using errcode = '22023';
  end if;
  update public.translations
     set text = btrim(p_text),
         status = 'approved',
         reviewed_source_text = source_text,
         engine = 'human',
         reviewed_by = (select auth.uid()),
         reviewed_at = now(),
         updated_at = now()
   where id = p_id and table_name = 'platform_content';
  get diagnostics n = row_count;
  return n = 1;
end;
$$;

-- Take a platform translation back to pending, for text wrong enough to be better absent than live (the shelter screen's Clear).
create or replace function public.clear_platform_translation(p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare n integer;
begin
  if not (select public.has_permission('translations.product')) then
    raise exception 'translations.product required' using errcode = '42501';
  end if;
  update public.translations
     set text = null, status = 'pending', reviewed_source_text = null, engine = null,
         reviewed_by = null, reviewed_at = null, updated_at = now()
   where id = p_id and table_name = 'platform_content';
  get diagnostics n = row_count;
  return n = 1;
end;
$$;

revoke all on function public.approve_platform_translation(uuid, text) from public, anon;
grant execute on function public.approve_platform_translation(uuid, text) to authenticated, service_role;
revoke all on function public.clear_platform_translation(uuid) from public, anon;
grant execute on function public.clear_platform_translation(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 3. The console's read of the queue state
-- ---------------------------------------------------------------------------
create or replace function public.product_admin_platform_translation_status()
returns table (row_id uuid, status text, engine text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_product_admin() then raise exception 'product admin only' using errcode = '42501'; end if;
  return query
    select t.row_id, t.status::text, t.engine
      from public.translations t
     where t.table_name = 'platform_content';
end;
$$;

revoke all on function public.product_admin_platform_translation_status() from public, anon;
grant execute on function public.product_admin_platform_translation_status() to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 4. The console save stops writing Thai (0441's body, minus th)
-- ---------------------------------------------------------------------------
create or replace function public.product_admin_set_platform_content(p_rows jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare r jsonb; n integer := 0;
begin
  if not public.is_product_admin() then raise exception 'product admin only' using errcode = '42501'; end if;
  if (select auth.jwt() ->> 'aal') is distinct from 'aal2' then raise exception 'second step (aal2) required' using errcode = '42501'; end if;
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then raise exception 'rows must be an array' using errcode = '22023'; end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    insert into public.platform_content (page, key, en, th, drive_file_id, updated_at, updated_by)
    values (r ->> 'page', r ->> 'key', coalesce(r ->> 'en', ''), '',
            nullif(btrim(r ->> 'drive_file_id'), ''), now(), (select auth.uid()))
    on conflict (page, key) do update set
      en = excluded.en,
      drive_file_id = case when r ? 'drive_file_id' then excluded.drive_file_id else public.platform_content.drive_file_id end,
      updated_at = now(),
      updated_by = (select auth.uid());
    n := n + 1;
  end loop;
  return n;
end;
$$;

do $report$
begin
  if not exists (select 1 from public.card_grants where card = 'approve_product_translations' and activity = 'translations.product') then
    raise exception '0477 the new card does not grant translations.product after this file ran';
  end if;
  if exists (select 1 from public.card_grants where card = 'approve_product_translations' and activity not in ('translations.view', 'translations.product')) then
    raise exception '0477 the new card grants something besides translations.view and translations.product';
  end if;
end
$report$;

notify pgrst, 'reload schema';

-- The status read is a plain select, which 0476's shelter_scope_select lets rls_definer do for a platform row, so it takes the owner the gate asks for.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.product_admin_platform_translation_status() owner to rls_definer;
  end if;
end $$;
