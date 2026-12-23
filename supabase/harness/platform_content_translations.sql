-- #ptxlq schema half (0476): a product-site line joins the translation queue with NO shelter. Rolls back.
-- Run: node scripts/run-harness.mjs supabase/harness/platform_content_translations.sql   (passes by raising 'HARNESS OK ptxlq schema')
-- Shelter scoping IS claimed here, so every anon/authenticated block sets request.jwt.claims (a bare run sends none and is a trusted caller).
begin;
do $$
declare u uuid; rid uuid; a uuid; pid uuid; r record; n int; failed boolean;
begin
  select id into u from auth.users where email is not null and id not in (select user_id from public.product_admins) order by created_at limit 1;
  select id into a from public.shelters order by created_at limit 1;
  insert into public.platform_content (page, key, en, th) values ('zz-ptxlq', 'new', 'Hello shelter', '') returning id into pid;
  insert into public.platform_content (page, key, en, th) values ('zz-ptxlq', 'old', 'Old line', 'ข้อความเก่า');

  -- 1. insert queues a PENDING row with no shelter, even when the saving request carried a shelter header
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  insert into public.platform_content (page, key, en, th) values ('zz-ptxlq', 'hdr', 'With header', '');
  select * into r from public.translations where table_name = 'platform_content'
    and row_id = (select id from public.platform_content where page='zz-ptxlq' and key='hdr');
  if r.status <> 'pending' or r.shelter_id is not null or r.target_lang <> 'th' then raise exception 'queued row wrong: % % %', r.status, r.shelter_id, r.target_lang; end if;

  insert into public.platform_content (page, key, en) values ('zz-ptxlq', 'order', '["a"]'), ('zz-ptxlq', 'src.a', 'note');
  if exists (select 1 from public.translations t join public.platform_content p on p.id = t.row_id where p.page = 'zz-ptxlq' and (p.key = 'order' or p.key like 'src.%')) then raise exception 'order or src row was queued'; end if;

  -- 2. an English change after approval makes it stale and keeps the Thai
  update public.translations set status='approved', text='สวัสดี', reviewed_source_text=source_text where table_name='platform_content' and row_id=pid;
  update public.platform_content set en = 'Hello again shelter' where id = pid;
  select * into r from public.translations where table_name='platform_content' and row_id=pid;
  if r.status <> 'stale' or r.text <> 'สวัสดี' or r.reviewed_source_text <> 'Hello shelter' then raise exception 'not stale: % % %', r.status, r.text, r.reviewed_source_text; end if;
  -- an edit to th alone does not touch the queue
  update public.translations set status='approved' where table_name='platform_content' and row_id=pid;
  update public.platform_content set th = 'x' where id = pid;
  if (select status from public.translations where table_name='platform_content' and row_id=pid) <> 'approved' then raise exception 'th edit re-queued'; end if;

  -- 3. the CHECK: no other table may hold a null-shelter translation
  failed := false;
  begin
    insert into public.translations (table_name, row_id, column_name, source_lang, target_lang, source_text, status, shelter_id)
    values ('residents', gen_random_uuid(), 'bio', 'en', 'th', 'x', 'pending', null);
  exception when check_violation or foreign_key_violation then failed := true; end;
  if not failed then raise exception 'a non-platform row took a null shelter'; end if;

  -- 4. scoping: u is NOT a product admin but holds translations.manage on shelter a (so the card policies pass and only 0392-style scoping is in play)
  delete from public.user_roles where user_id = u;
  insert into public.roles (shelter_id, key, name, kind) values (a, 'zz_ptxlq', 'ZZ ptxlq', 'custom') returning id into rid;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'translations.manage', 2, a);
  insert into public.user_roles (user_id, role_id, shelter_id) values (u, rid, a);
  -- scoping: a signed-in login on a shelter READS the platform rows, can NOT write them; shelter rows stay scoped
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into n from public.translations where table_name='platform_content' and row_id = pid;
  if n <> 1 then raise exception 'authenticated cannot read a platform row: %', n; end if;
  update public.translations set status='approved' where table_name='platform_content' and row_id = pid;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'authenticated wrote a platform row: %', n; end if;
  reset role;

  -- 5. anon reads no translations row (no grant, or no row), while the public view serves the approved text and nothing unapproved
  update public.translations set status='approved', text='สวัสดี' where table_name='platform_content' and row_id=pid;
  set local role anon;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  failed := false;
  begin
    select count(*) into n from public.translations where table_name='platform_content';
    if n <> 0 then raise exception 'anon read translations: %', n; end if;
  exception when insufficient_privilege then failed := true; end;
  -- Restated 2026-12-23 (#wrtst t6): the view's translations are {column: {lang: text}} (private.approved_translations), not {column: {text: ...}}.
  select count(*) into n from public.public_platform_content where page='zz-ptxlq' and key='new' and translations -> 'en' ->> 'th' = 'สวัสดี';
  if n <> 1 then raise exception 'public view lacks the approved text: %', n; end if;
  select count(*) into n from public.public_platform_content where page='zz-ptxlq' and key='hdr' and translations is not null;
  if n <> 0 then raise exception 'public view shows an unapproved translation'; end if;
  reset role;

  -- 6. a PRODUCT ADMIN may write the row and the queue follows: edit then delete, both as an authenticated aal2 product admin
  insert into public.product_admins (user_id) values (u);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  perform public.product_admin_set_platform_content('[{"page":"zz-ptxlq","key":"new","en":"Edited by a product admin","th":""}]'::jsonb);
  if (select status from public.translations where table_name='platform_content' and row_id=pid) <> 'stale' then raise exception 'product admin edit did not requeue'; end if;
  perform public.product_admin_delete_platform_content('zz-ptxlq', 'new');
  reset role;
  if exists (select 1 from public.translations where table_name='platform_content' and row_id=pid) then raise exception 'orphan translation left'; end if;

  raise exception 'HARNESS OK ptxlq schema';
end $$;
rollback;
