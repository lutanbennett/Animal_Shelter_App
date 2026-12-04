-- #ptxlq app half (0477): the approve press for a platform row. Rolls back. Run (AFTER 0477 is applied to dev):
--   node scripts/run-harness.mjs supabase/harness/approve_platform_translation.sql   (passes by raising 'HARNESS OK ptxlq approve')
-- Shelter scoping IS claimed here (a card holder on shelter a writes a NULL-shelter row), so every authenticated block sets request.jwt.claims.
begin;
do $$
declare u uuid; v uuid; rid uuid; rid2 uuid; a uuid; pid uuid; sid uuid; r record; n int; failed boolean; ok boolean;
begin
  select id into u from auth.users where email is not null and id not in (select user_id from public.product_admins) order by created_at limit 1;
  select id into v from auth.users where email is not null and id not in (select user_id from public.product_admins) and id <> u order by created_at limit 1;
  select id into a from public.shelters order by created_at limit 1;
  insert into public.platform_content (page, key, en, th) values ('zz-ptxlq2', 'line', 'Hello shelter', '') returning id into pid;
  select id into sid from public.translations where table_name = 'platform_content' and row_id = pid;
  if sid is null then raise exception 'the line was not queued'; end if;

  -- u: holds the CARD'S two activities (what card approve_product_translations grants) and is NOT a product admin.
  -- v: holds translations.manage only (a shelter manager): must NOT be able to approve a platform row.
  delete from public.user_roles where user_id in (u, v);
  insert into public.roles (shelter_id, key, name, kind) values (a, 'zz_ptxlq2', 'ZZ ptxlq2', 'custom') returning id into rid;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'translations.view', 2, a), (rid, 'translations.product', 2, a);
  insert into public.user_roles (user_id, role_id, shelter_id) values (u, rid, a);
  insert into public.roles (shelter_id, key, name, kind) values (a, 'zz_ptxlq2b', 'ZZ ptxlq2b', 'custom') returning id into rid2;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid2, 'translations.view', 2, a), (rid2, 'translations.manage', 2, a);
  insert into public.user_roles (user_id, role_id, shelter_id) values (v, rid2, a);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);

  -- 1. the card holder approves: row goes approved, snapshot taken, reviewer recorded; the shelter column stays null
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  ok := public.approve_platform_translation(sid, '  สวัสดีศูนย์  ');
  reset role;
  if not ok then raise exception 'the card holder could not approve'; end if;
  select * into r from public.translations where id = sid;
  if r.status <> 'approved' or r.text <> 'สวัสดีศูนย์' or r.reviewed_source_text <> 'Hello shelter' or r.engine <> 'human' or r.reviewed_by <> u or r.shelter_id is not null then
    raise exception 'approved row wrong: % % % % % %', r.status, r.text, r.reviewed_source_text, r.engine, r.reviewed_by, r.shelter_id;
  end if;
  -- and the public view now serves it
  if (select translations -> 'en' ->> 'text' from public.public_platform_content where id = pid) <> 'สวัสดีศูนย์' then raise exception 'public view does not serve the approved text'; end if;

  -- 2. an English edit makes it stale (made with no claims, a trusted caller: the queue trigger's own write is not what this proves); the public view then carries NOTHING (the site falls back to English, never out-of-date Thai)
  perform set_config('request.jwt.claims', '', true);
  update public.platform_content set en = 'Hello again' where id = pid;
  if (select status from public.translations where id = sid) <> 'stale' then raise exception 'not stale after an English edit'; end if;
  if (select translations from public.public_platform_content where id = pid) is not null then raise exception 'a stale translation is still public'; end if;

  -- 3. a shelter manager (translations.manage, no translations.product) is refused, and nothing changes
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', v, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  failed := false;
  begin perform public.approve_platform_translation(sid, 'should not land'); exception when insufficient_privilege then failed := true; end;
  reset role;
  if not failed then raise exception 'a login without translations.product approved a platform row'; end if;
  if (select text from public.translations where id = sid) <> 'สวัสดีศูนย์' then raise exception 'the refused call changed the row'; end if;

  -- 4. anon is refused
  set local role anon;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  failed := false;
  begin perform public.approve_platform_translation(sid, 'x'); exception when insufficient_privilege then failed := true; end;
  reset role;
  if not failed then raise exception 'anon approved a platform row'; end if;

  -- 5. the function touches platform rows only: a shelter row with the same id shape is untouched
  insert into public.translations (table_name, row_id, column_name, source_lang, target_lang, source_text, status, shelter_id)
  values ('residents', gen_random_uuid(), 'bio', 'en', 'th', 'x', 'pending', a) returning id into pid;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  ok := public.approve_platform_translation(pid, 'ไม่ควรเขียน');
  reset role;
  if ok then raise exception 'approve_platform_translation wrote a shelter row'; end if;
  if (select status from public.translations where id = pid) <> 'pending' then raise exception 'a shelter row was changed'; end if;

  -- 6. clear takes a platform row back to pending
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  ok := public.clear_platform_translation(sid);
  reset role;
  select * into r from public.translations where id = sid;
  if not ok or r.status <> 'pending' or r.text is not null or r.reviewed_by is not null then raise exception 'clear did not reset the row'; end if;

  -- 7. the console's status read: a product admin sees the state, a non-admin is refused
  insert into public.product_admins (user_id) values (u);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into n from public.product_admin_platform_translation_status() where row_id = (select row_id from public.translations where id = sid) and status = 'pending';
  reset role;
  if n <> 1 then raise exception 'status read did not return the row: %', n; end if;
  delete from public.product_admins where user_id = u;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  failed := false;
  begin perform * from public.product_admin_platform_translation_status(); exception when insufficient_privilege then failed := true; end;
  reset role;
  if not failed then raise exception 'a non-product-admin read the status'; end if;

  -- 8. the console save ignores th: an English edit through it leaves th as it was
  update public.platform_content set th = 'เดิม' where page = 'zz-ptxlq2';
  insert into public.product_admins (user_id) values (u);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  perform public.product_admin_set_platform_content('[{"page":"zz-ptxlq2","key":"line","en":"Third English","th":"ควรถูกละเลย"}]'::jsonb);
  perform public.product_admin_set_platform_content('[{"page":"zz-ptxlq2","key":"fresh","en":"A new line","th":"ควรถูกละเลย"}]'::jsonb);
  reset role;
  if (select th from public.platform_content where page = 'zz-ptxlq2' and key = 'line') <> 'เดิม' then raise exception 'the save wrote th on update'; end if;
  if (select th from public.platform_content where page = 'zz-ptxlq2' and key = 'fresh') <> '' then raise exception 'the save wrote th on insert'; end if;

  raise exception 'HARNESS OK ptxlq approve';
end $$;
rollback;
