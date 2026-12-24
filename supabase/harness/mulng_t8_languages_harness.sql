-- #mulng t8 harness (0608), restated #hrsix: draft and read a label in a second language code. Everything rolls back; the result is raised as an error.
-- Run: node scripts/run-harness.mjs supabase/harness/mulng_t8_languages_harness.sql
begin;
do $$
declare
  a uuid; u uuid := gen_random_uuid(); r uuid; tbl text; col text; rid text; rep text := ''; ok boolean; st text; dt text; thdt text;
begin
  select id into a from shelters where key = 'lanna';
  insert into auth.users (id, email) values (u, 'h-mulng8@example.invalid');
  insert into roles (key, name, kind, shelter_id) values ('h_mulng8', 'h', 'custom', a) returning id into r;
  insert into role_permissions (role_id, activity, level, shelter_id) values (r, 'translations.manage', 2, a), (r, 'translations.propose', 2, a);
  insert into user_roles (user_id, role_id, shelter_id) values (u, r, a);
  for tbl, col in select t.table_name, t.column_name from translatable_labels t
     where t.table_name <> 'site_content' and exists (select 1 from information_schema.columns c where c.table_schema='public' and c.table_name=t.table_name and c.column_name='shelter_id') loop
    execute format('select x.id::text from %I x where x.shelter_id = %L and nullif(btrim(x.%I),'''') is not null limit 1', tbl, a, col) into rid;
    exit when rid is not null;
  end loop;
  rep := rep || 'target=' || coalesce(tbl,'none') || '.' || coalesce(col,'') || E'\n';
  rep := rep || 'afterinsert=' || coalesce((select labels::text || '/' || coalesce(text_th,'null') from label_drafts where table_name=t.tn and row_id=rid and column_name=t.cn),'none') || E'\n';
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  set local role authenticated;
  ok := propose_label('fr', tbl, rid, col, 'harness-fr'); rep := rep || 'propose fr=' || coalesce(ok::text,'NULL') || E'\n';
  ok := propose_label_th(tbl, rid, col, 'harness-th'); rep := rep || 'propose th (wrapper)=' || coalesce(ok::text,'NULL') || E'\n';
  select status, draft_text_th into st, dt from label_translations_for('fr') where table_name = tbl and row_id = rid and column_name = col;
  rep := rep || 'fr: status=' || coalesce(st,'NULL') || ' draft=' || coalesce(dt,'NULL') || E'\n';
  select draft_text_th into thdt from label_translations() where table_name = tbl and row_id = rid and column_name = col;
  rep := rep || 'th via label_translations(): draft=' || coalesce(thdt,'NULL') || E'\n';
  begin perform propose_label('en', tbl, rid, col, 'x'); rep := rep || E'en: NOT refused\n';
  exception when others then rep := rep || 'en refused: ' || sqlerrm || E'\n'; end;
  ok := propose_label('fr', tbl, rid, col, ''); 
  select draft_text_th into thdt from label_translations_for('th') where table_name = tbl and row_id = rid and column_name = col;
  rep := rep || 'after discarding fr, th draft still=' || coalesce(thdt,'NULL') || E'\n';
  if dt is distinct from 'harness-fr' or thdt is distinct from 'harness-th' then rep := rep || E'MISMATCH\n'; end if;
  reset role;
  -- Restated #hrsix: this used to END by raising its report whatever happened, so the runner (which passes only on HARNESS OK) always failed it.
  -- It now asserts each line it reported: both drafts landed, English is refused, discarding French leaves the Thai draft alone.
  if tbl is null or rid is null then raise exception E'no label row to draft on\n%', rep; end if;
  if rep like '%MISMATCH%' or rep like '%en: NOT refused%' or rep not like '%en refused: label.bad_language%' then
    raise exception E'HARNESS FAIL\n%', rep; end if;
  raise exception E'HARNESS OK\n%', rep;
end $$;
rollback;
