-- consumer: scripts/check-map-rooms.mjs
-- (write-time snapshot: only that script reads the widened key by name; no src/ or worker/ path reads shelters.languages yet.
-- Everything else here is read inside SQL: queue_translations() and private.translation_targets().)
--
-- #mulng, structural half. The translation table allowed exactly one translation per field and the queuing
-- path assumed exactly two languages. This removes both assumptions and adds NO language: locales stays
-- ["en","th"], no dictionary is added, no shelter is given a third language.
--
--   1. translations is unique per (table, row, column, TARGET LANGUAGE), so one field can carry one row per language.
--   2. source_lang / target_lang are no longer pinned to en|th by a CHECK (a second place a third language was
--      physically refused); they must still look like a language code.
--   3. shelters.languages says which languages a shelter publishes in. Default {en,th}, so nothing changes today.
--   4. other_language() ("the other one") is replaced by private.translation_targets(): the fan-out, every language
--      the shelter publishes in except the one the text was written in.
--   5. queue_translations() (0476's body) queues one row per target and removes rows for languages no longer targeted.
--
-- docs/decisions/2026-12-06-translations-per-language.md.

-- 1. where a shelter's languages live: a column, not a join table (decision file says why)
alter table public.shelters add column if not exists languages text[] not null default array['en','th']::text[];
alter table public.shelters drop constraint if exists shelters_languages_valid;
alter table public.shelters add constraint shelters_languages_valid check (
  cardinality(languages) >= 1
  and array_to_string(languages, ',') ~ '^[a-z]{2,3}(,[a-z]{2,3})*$'
);

-- 2. the fan-out. A shelter's languages minus the source. No shelter (platform_content belongs to none) or an
-- unknown one takes the deployment default pair, which is what other_language() assumed for everyone.
create or replace function private.translation_targets(p_source text, p_shelter uuid)
returns text[]
language sql
stable
-- security INVOKER on purpose: it only runs inside queue_translations(), owned by rls_definer, which reads shelters. A definer would need a card check (hard-coded-security).
set search_path to 'public'
as $$
  select coalesce(array(
    select distinct l
      from unnest(coalesce((select s.languages from public.shelters s where s.id = p_shelter),
                           array['en','th']::text[])) as l
     where l <> p_source
     order by l
  ), '{}'::text[]);
$$;
revoke all on function private.translation_targets(text, uuid) from public, anon, authenticated;
-- queue_translations() is owned by rls_definer, so that role is the one that must be able to call it (the harness caught this).
grant execute on function private.translation_targets(text, uuid) to rls_definer;

-- 3. the queuing path: 0476's body, with the arbiter widened and the target a loop instead of other_language().
-- Replaced BEFORE the old key is dropped so no statement is ever left naming a key that is not there.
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
  v_target text;
  v_targets text[];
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
    v_targets := private.translation_targets(v_lang, v_shelter);

    -- a language this text is no longer translated INTO (the source flipped language, or the shelter dropped one)
    delete from translations
     where table_name = tg_table_name
       and row_id = new.id
       and column_name = v_field.column_name
       and not (target_lang = any (v_targets));

    foreach v_target in array v_targets loop
      insert into translations
        (table_name, row_id, column_name, source_lang, target_lang, source_text, status, shelter_id)
      values
        (tg_table_name, new.id, v_field.column_name, v_lang, v_target, v_new, 'pending', v_shelter)
      on conflict (table_name, row_id, column_name, target_lang) do update set
        source_text = excluded.source_text,
        source_lang = excluded.source_lang,
        status = case
          when translations.text is null then 'pending'::translation_status
          else 'stale'::translation_status
        end,
        updated_at = now();
    end loop;
  end loop;

  return new;
end;
$$;

-- 4. the key
do $$
begin
  if not exists (select 1 from pg_constraint where conrelid = 'public.translations'::regclass and conname = 'translations_one_per_field_lang') then
    alter table public.translations
      add constraint translations_one_per_field_lang unique (table_name, row_id, column_name, target_lang);
  end if;
end $$;
alter table public.translations drop constraint if exists translations_one_per_field;

-- 5. the language checks: a code, not a list of two
alter table public.translations drop constraint if exists translations_source_lang_check;
alter table public.translations drop constraint if exists translations_target_lang_check;
alter table public.translations drop constraint if exists translations_lang_format;
alter table public.translations add constraint translations_lang_format check (
  source_lang ~ '^[a-z]{2,3}$' and target_lang ~ '^[a-z]{2,3}$'
);

-- 6. the binary lookup has no remaining caller (queue_translations was the only live one; the rest were one-off backfills)
drop function if exists public.other_language(text);
