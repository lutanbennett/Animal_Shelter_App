-- #mulng structural half (0490): one translation row per FIELD AND TARGET LANGUAGE; the queuing fan-out. Rolls back.
-- Run: node scripts/run-harness.mjs supabase/harness/translations_per_language.sql   (passes by raising 'HARNESS OK translations per language')
-- This proves NOTHING about shelter scoping or anon: it sends no jwt claims, so is_trusted_caller() is true and every per-shelter policy stands aside.
begin;
do $$
declare
  rid uuid := gen_random_uuid();
  failed boolean;
  n int;
  sh uuid;
  t text[];
begin
  -- 1. the widened key: two target languages for one field coexist (platform_content belongs to no shelter)
  insert into public.translations (table_name, row_id, column_name, source_lang, target_lang, source_text)
    values ('platform_content', rid, 'en', 'en', 'th', 'Hello');
  insert into public.translations (table_name, row_id, column_name, source_lang, target_lang, source_text)
    values ('platform_content', rid, 'en', 'en', 'vi', 'Hello');
  select count(*) into n from public.translations where row_id = rid;
  if n <> 2 then raise exception 'two languages did not coexist: %', n; end if;

  -- 2. the same field AND language twice is still refused
  failed := false;
  begin
    insert into public.translations (table_name, row_id, column_name, source_lang, target_lang, source_text)
      values ('platform_content', rid, 'en', 'en', 'th', 'Hello again');
  exception when unique_violation then failed := true; end;
  if not failed then raise exception 'a duplicate field+language was admitted'; end if;

  -- 3. a language code is still checked, and source <> target still holds
  failed := false;
  begin
    insert into public.translations (table_name, row_id, column_name, source_lang, target_lang, source_text)
      values ('platform_content', rid, 'en', 'en', 'Vietnamese', 'x');
  exception when check_violation then failed := true; end;
  if not failed then raise exception 'a malformed language code was admitted'; end if;
  failed := false;
  begin
    insert into public.translations (table_name, row_id, column_name, source_lang, target_lang, source_text)
      values ('platform_content', gen_random_uuid(), 'en', 'th', 'th', 'x');
  exception when check_violation then failed := true; end;
  if not failed then raise exception 'source = target was admitted'; end if;

  -- 4. the fan-out: no shelter takes the default pair; a three-language shelter fans out to the other two; one language fans out to nothing
  if private.translation_targets('en', null) <> array['th'] then raise exception 'default en -> %', private.translation_targets('en', null); end if;
  if private.translation_targets('th', null) <> array['en'] then raise exception 'default th -> %', private.translation_targets('th', null); end if;
  select id into sh from public.shelters order by created_at limit 1;
  update public.shelters set languages = array['en','th','vi'] where id = sh;
  t := private.translation_targets('en', sh);
  if t <> array['th','vi'] then raise exception 'three-language en -> %', t; end if;
  t := private.translation_targets('th', sh);
  if t <> array['en','vi'] then raise exception 'three-language th -> %', t; end if;
  update public.shelters set languages = array['en'] where id = sh;
  if cardinality(private.translation_targets('en', sh)) <> 0 then raise exception 'one-language shelter still has targets'; end if;
  failed := false;
  begin update public.shelters set languages = '{}' where id = sh; exception when check_violation then failed := true; end;
  if not failed then raise exception 'an empty language list was admitted'; end if;

  -- 5. the queuing trigger on a real table: a new English FAQ line queues Thai (the default pair), through the new arbiter
  insert into public.platform_content (page, key, en) values ('zz-mulng', 'zz_probe', 'A probe sentence');
  select count(*) into n from public.translations t join public.platform_content p on p.id = t.row_id
   where p.page = 'zz-mulng' and t.target_lang = 'th' and t.status = 'pending' and t.source_lang = 'en';
  if n <> 1 then raise exception 'insert did not queue one Thai row: %', n; end if;
  update public.platform_content set en = 'A probe sentence, edited' where page = 'zz-mulng';
  select count(*) into n from public.translations t join public.platform_content p on p.id = t.row_id where p.page = 'zz-mulng';
  if n <> 1 then raise exception 'an edit left % rows, not 1', n; end if;
  -- a Thai source flips the target to English and drops the Thai row
  update public.platform_content set en = 'นี่คือประโยคทดสอบ' where page = 'zz-mulng';
  select count(*) into n from public.translations t join public.platform_content p on p.id = t.row_id
   where p.page = 'zz-mulng' and t.target_lang = 'en' and t.source_lang = 'th';
  if n <> 1 then raise exception 'a Thai source did not queue English: %', n; end if;
  select count(*) into n from public.translations t join public.platform_content p on p.id = t.row_id
   where p.page = 'zz-mulng' and t.target_lang = 'th';
  if n <> 0 then raise exception 'the old Thai row survived the flip'; end if;

  raise exception 'HARNESS OK translations per language';
end $$;
rollback;
