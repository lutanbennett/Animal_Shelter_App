-- consumer: src/lib/site/product-content.ts, src/app/platform/content/actions.ts
-- (the second is the app half, `product-translation-app`, not on main yet; nothing reads the new columns until it lands)
--
-- #ptxlq, SCHEMA HALF. The product site's words (platform_content, 0441) join the translation pipeline the shelters already use
-- (translatable_fields / queue_translations / translations, 0056 onward) instead of keeping the Thai beside the English where it is approved
-- the moment it is typed. Option (a) of the item. Specification for the app half, and every choice below with its reason:
-- docs/decisions/2026-12-04-product-translation-schema.md.
--
--   1. platform_content gets `id uuid` (unique), the row_id the pipeline needs. (page, key) stays the primary key.
--   2. translations.shelter_id may be NULL for platform_content rows ONLY (0448's and 0474's shape: a row that belongs to nobody).
--      NOT NULL comes off; a CHECK puts the guarantee back for every other table, so 0397's rule still holds for shelter rows.
--   3. 0392's shelter_scope_select on translations learns the same exception, so a card-holder on the Translations screen can READ
--      a platform row; UPDATE and DELETE are open to a product administrator only (the approve press is a definer function, app half). Nothing is loosened for a row that has a shelter.
--   4. (platform_content, en) is registered in translatable_fields, queue_translations() is re-cut so a platform row is stamped with NO
--      shelter (not the request's header shelter), and the queue/drop triggers are attached.
--   5. Existing Thai is carried over as approved rows (it was approved by construction), English-only rows become pending.
--   6. public_platform_content gains `id` and `translations` (approved rows only) at the END, so existing readers are unaffected.
--      `th` stays until the app half stops writing it; retiring it is that PR's migration, not this one.
-- Additive and re-runnable.
-- TO UNDO, in a new file: drop the two triggers; delete from translations where table_name = 'platform_content'; delete from translatable_fields
--   where table_name = 'platform_content'; alter table translations drop constraint translations_shelter_unless_platform, alter column shelter_id set not null;
--   restore 0392's shelter_scope_select and 0397's queue_translations(); re-create the view without the two columns; drop column platform_content.id.

-- 1. identity
alter table public.platform_content add column if not exists id uuid not null default gen_random_uuid();
create unique index if not exists platform_content_id_key on public.platform_content (id);

-- 2. a platform row has no shelter, and only a platform row may
alter table public.translations alter column shelter_id drop not null;
alter table public.translations drop constraint if exists translations_shelter_unless_platform;
alter table public.translations add constraint translations_shelter_unless_platform
  check (shelter_id is not null or table_name = 'platform_content');

-- 3. scope exceptions. SELECT: any signed-in login may READ a platform row (the Translations screen is card-governed and shows it).
--    UPDATE and DELETE: only a product administrator. This is NOT about who may press approve (that is a definer function, app half): the
--    definer functions that maintain the queue (queue_translations, drop_translations) are owned by rls_definer and ARE bound by these
--    restrictive policies, so without it a product administrator saving or deleting a line would leave the queue untouched (delete: silently,
--    harness-measured; update: an error). is_product_admin() is the existing list (0411), outside the card system, and a shelter login that is not
--    on it still cannot write a platform row. Nothing is loosened for a row that has a shelter.
drop policy if exists shelter_scope_select on public.translations;
create policy shelter_scope_select on public.translations as restrictive for select to anon, authenticated
  using (public.is_trusted_caller()
         or shelter_id = public.current_shelter_id()
         or (shelter_id is null and table_name = 'platform_content'));
drop policy if exists shelter_scope_update on public.translations;
create policy shelter_scope_update on public.translations as restrictive for update to anon, authenticated
  using (public.is_trusted_caller()
         or shelter_id = public.current_shelter_id()
         or (shelter_id is null and table_name = 'platform_content' and public.is_product_admin()));
drop policy if exists shelter_scope_delete on public.translations;
create policy shelter_scope_delete on public.translations as restrictive for delete to anon, authenticated
  using (public.is_trusted_caller()
         or shelter_id = public.current_shelter_id()
         or (shelter_id is null and table_name = 'platform_content' and public.is_product_admin()));

-- 4. register, re-cut, attach
insert into public.translatable_fields (table_name, column_name, tier)
values ('platform_content', 'en', 'reviewed')
on conflict do nothing;

-- 0397's body; the ONE change is v_shelter: platform_content rows belong to no shelter, whatever header the saving request carried.
create or replace function public.queue_translations()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_field record;
  v_new text;
  v_old text;
  v_lang text;
  v_shelter uuid := case when tg_table_name = 'platform_content' then null
                         else coalesce(nullif(to_jsonb(new) ->> 'shelter_id', '')::uuid, public.current_shelter_id()) end;
begin
  -- not a sentence for a reader: the FAQ's `order` row (a JSON list, 2026-12-04-faq-from-the-console.md) and its `src.*` provenance notes. Never queued.
  if tg_table_name = 'platform_content'
     and (to_jsonb(new) ->> 'key' = 'order' or to_jsonb(new) ->> 'key' like 'src.%') then
    return new;
  end if;

  for v_field in
    select column_name from translatable_fields where table_name = tg_table_name
  loop
    v_new := nullif(btrim(to_jsonb(new) ->> v_field.column_name), '');
    v_old := case when tg_op = 'UPDATE'
                  then nullif(btrim(to_jsonb(old) ->> v_field.column_name), '')
                  else null end;

    if v_new is not distinct from v_old then
      continue;
    end if;

    if v_new is null then
      delete from translations
       where table_name = tg_table_name
         and row_id = new.id
         and column_name = v_field.column_name;
      continue;
    end if;

    v_lang := detect_language(v_new);

    insert into translations
      (table_name, row_id, column_name, source_lang, target_lang, source_text, status, shelter_id)
    values
      (tg_table_name, new.id, v_field.column_name, v_lang, other_language(v_lang), v_new, 'pending', v_shelter)
    on conflict (table_name, row_id, column_name) do update set
      source_text = excluded.source_text,
      source_lang = excluded.source_lang,
      target_lang = excluded.target_lang,
      text = case when translations.target_lang = excluded.target_lang
                  then translations.text else null end,
      status = case
        when translations.target_lang <> excluded.target_lang then 'pending'::translation_status
        when translations.text is null then 'pending'::translation_status
        else 'stale'::translation_status
      end,
      updated_at = now();
  end loop;

  return new;
end;
$$;

drop trigger if exists platform_content_queue_translations on public.platform_content;
create trigger platform_content_queue_translations
  after insert or update of en on public.platform_content
  for each row execute function public.queue_translations();
drop trigger if exists platform_content_drop_translations on public.platform_content;
create trigger platform_content_drop_translations
  after delete on public.platform_content
  for each row execute function public.drop_translations();

-- 5. carry the existing Thai over: it was approved when it was typed, so it arrives approved against the English it sits beside.
insert into public.translations
  (table_name, row_id, column_name, source_lang, target_lang, source_text, reviewed_source_text, text, status, engine, reviewed_at, shelter_id)
select 'platform_content', p.id, 'en', 'en', 'th', btrim(p.en), btrim(p.en), btrim(p.th), 'approved', 'human', now(), null
  from public.platform_content p
 where nullif(btrim(p.en), '') is not null and nullif(btrim(p.th), '') is not null
   and p.key <> 'order' and p.key not like 'src.%'
on conflict (table_name, row_id, column_name) do nothing;

insert into public.translations
  (table_name, row_id, column_name, source_lang, target_lang, source_text, status, shelter_id)
select 'platform_content', p.id, 'en', 'en', 'th', btrim(p.en), 'pending', null
  from public.platform_content p
 where nullif(btrim(p.en), '') is not null and nullif(btrim(p.th), '') is null
   and p.key <> 'order' and p.key not like 'src.%'
on conflict (table_name, row_id, column_name) do nothing;

delete from public.translations t using public.platform_content p
 where t.table_name = 'platform_content' and t.row_id = p.id and (p.key = 'order' or p.key like 'src.%');

-- 6. the public read: approved translations ride along, appended so nothing that reads the view by name changes.
create or replace view public.public_platform_content as
select page, key, en, th, drive_file_id, updated_at,
       id,
       private.approved_translations('platform_content', id) as translations
from public.platform_content;

grant select on public.public_platform_content to anon, authenticated, service_role;

notify pgrst, 'reload schema';
