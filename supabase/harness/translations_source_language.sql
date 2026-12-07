-- #mulng detection (0499): the source language comes from the author where the alphabet cannot say. Rolls back.
-- Run: node scripts/run-harness.mjs supabase/harness/translations_source_language.sql   (passes by raising 'HARNESS OK source language')
-- This proves NOTHING about shelter scoping or anon: it sends no jwt claims, so is_trusted_caller() is true and every per-shelter policy stands aside.
begin;
do $$
declare
  m uuid;
  sh uuid;

  c record;
  got text;
begin
  select id, shelter_id into m, sh from public.maintenance order by id limit 1;
  if m is null then raise exception 'no maintenance row to write to'; end if;

  for c in
    select * from (values
      -- n, shelter languages, author header, text written, expected source, expected targets
      (1, '{en,th,vi}', 'vi', 'Con cho can duoc tam', 'vi', 'en,th'),   -- fails before 0499 (read as en)
      (2, '{en,th}',    'en', 'The dog needs a bath', 'en', 'th'),
      (3, '{en,th}',    'th', 'หมาต้องอาบน้ำ', 'th', 'en'),
      (4, '{en,th}',    'en', 'หมาต้องอาบน้ำวันนี้', 'th', 'en'),            -- Thai typed on an English screen
      (5, '{en,th}',    'th', 'The cat needs a bath', 'en', 'th'),      -- English typed on a Thai screen
      (6, '{en,th}',    null, 'No header on this write', 'en', 'th'),
      (7, '{en,th}',    null, 'ไม่มีส่วนหัว', 'th', 'en'),
      (8, '{vi,en}',    null, 'Khong co tieu de', 'vi', 'en'),          -- no author: the shelter's first language
      (9, '{en,th}',    'vi', 'Author language not published here', 'en', 'th'),
      (10,'{en,th}',    'Not A Code', 'A forged header is ignored', 'en', 'th')
    ) as v(n, langs, author, txt, src, targets)
  loop
    update public.shelters set languages = c.langs::text[] where id = sh;
    perform set_config('request.headers',
      case when c.author is null then '' else json_build_object('x-author-lang', c.author)::text end, true);
    update public.maintenance set title = c.txt where id = m;
    select string_agg(distinct source_lang, ',') || ' -> ' || string_agg(target_lang, ',' order by target_lang) into got
      from public.translations where table_name = 'maintenance' and row_id = m and column_name = 'title';
    if got is distinct from c.src || ' -> ' || c.targets then
      raise exception 'case %: expected % -> %, got %', c.n, c.src, c.targets, got;
    end if;
  end loop;

  raise exception 'HARNESS OK source language';
end $$;
rollback;
