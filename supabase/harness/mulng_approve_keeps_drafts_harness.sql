-- Harness for #mulng t12 (0625). Rolled back. Proves approve_label_th keeps another language's draft and
-- deletes a th-only draft. It runs as an authenticated login with x-shelter-id; it proves nothing about anon.
-- Run: node scripts/run-harness.mjs supabase/harness/mulng_approve_keeps_drafts_harness.sql
begin;
do $$
declare
  a uuid; u uuid := gen_random_uuid(); r uuid; t record; rep text := '';
  rid text; ok boolean; n int; keep boolean;
begin
  select id into a from shelters where key = 'lanna';
  insert into auth.users (id, email) values (u, 'h-mulng@example.invalid');
  insert into roles (key, name, kind, shelter_id) values ('h_mulng', 'h', 'custom', a) returning id into r;
  insert into role_permissions (role_id, activity, level, shelter_id) values (r, 'translations.manage', 2, a);
  insert into user_roles (user_id, role_id, shelter_id) values (u, r, a);
  for t in select l.table_name tn, l.column_name cn from translatable_labels l
           where l.table_name <> 'site_content' and exists (select 1 from information_schema.columns c where c.table_schema='public' and c.table_name=l.table_name and c.column_name='shelter_id') loop
    execute format('select x.id::text from %I x where x.shelter_id = %L and nullif(btrim(x.%I),'''') is not null limit 2', t.tn, a, t.cn) into rid;
    exit when rid is not null;
  end loop;
  rep := rep || 'target=' || coalesce(t.tn,'none') || '.' || coalesce(t.cn,'') || E'\n';
  -- case 1: th + another language
  insert into label_drafts (table_name,row_id,column_name,labels,source_text,shelter_id)
    values (t.tn, rid, t.cn, '{"th":"h-th","xx":"h-xx"}'::jsonb, 'src', a)
    on conflict (table_name,row_id,column_name) do update set labels = excluded.labels;
  rep := rep || 'afterinsert=' || coalesce((select labels::text || '/' || coalesce(text_th,'null') from label_drafts where table_name=t.tn and row_id=rid and column_name=t.cn),'none') || E'\n';
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  set local role authenticated;
  begin ok := approve_label_th(t.tn, rid, t.cn); exception when others then rep := rep || 'REFUSED ' || sqlerrm || E'\n'; end;
  reset role;
  select labels ? 'xx' and not (labels ? 'th') into keep from label_drafts where table_name=t.tn and row_id=rid and column_name=t.cn;
  rep := rep || 'case1 approve=' || ok || ' other-language draft kept and th removed=' || coalesce(keep::text,'ROW GONE') || E'\n';
  rep := rep || 'after1 draft=' || coalesce((select labels::text || '/' || coalesce(text_th,'null') from label_drafts where table_name=t.tn and row_id=rid and column_name=t.cn),'none') || E'\n';
  -- case 2: th only
  update label_drafts set labels = '{"th":"h-th2"}'::jsonb where table_name=t.tn and row_id=rid and column_name=t.cn;
  set local role authenticated;
  begin ok := approve_label_th(t.tn, rid, t.cn); exception when others then rep := rep || 'REFUSED ' || sqlerrm || E'\n'; end;
  reset role;
  select count(*) into n from label_drafts where table_name=t.tn and row_id=rid and column_name=t.cn;
  rep := rep || 'case2 th-only row remaining=' || n || E'\n';
  raise exception E'HARNESS RESULT\n%', rep;
end $$;
rollback;
