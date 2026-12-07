-- consumer: src/lib/supabase/server.ts
-- (server.ts sends the x-author-lang header that private.source_language() reads.)
--
-- #mulng, detection clause. queue_translations() decided a text's source language with detect_language(), which
-- only tells Thai letters from A-Za-z, so any other Latin-script language (Vietnamese) was filed as English.
--
--   * Thai script still says Thai: no other language here is written in it, so that is not a guess.
--   * Anything else is the AUTHOR's language (the x-author-lang request header), if the shelter publishes in it.
--   * No usable author language (service role, scripts, a Thai-interface author typing in Latin letters):
--     the shelter's first language that is not Thai.
--
-- detect_language() stays, now only as the "is this Thai script?" test. Adds no language.
-- docs/decisions/2026-12-07-source-language-from-the-author.md.

create or replace function private.source_language(p_text text, p_shelter uuid)
returns text
language plpgsql
stable
-- security INVOKER, as private.translation_targets (0490): it only runs inside queue_translations().
set search_path to 'public'
as $$
declare
  v_langs text[] := coalesce((select s.languages from public.shelters s where s.id = p_shelter),
                             array['en','th']::text[]);
  v_author text := nullif(current_setting('request.headers', true), '')::json ->> 'x-author-lang';
begin
  if public.detect_language(p_text) = 'th' then
    return 'th';
  end if;
  if v_author <> 'th' and v_author = any (v_langs) then
    return v_author;
  end if;
  return coalesce((select l from unnest(v_langs) with ordinality as u(l, i) where l <> 'th' order by i limit 1), 'en');
end;
$$;
revoke all on function private.source_language(text, uuid) from public, anon, authenticated;
grant execute on function private.source_language(text, uuid) to rls_definer;

-- 0490's body with one line changed: the source language.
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

    v_lang := private.source_language(v_new, v_shelter);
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
