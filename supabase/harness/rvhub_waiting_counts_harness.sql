-- Harness for #rvhub t1 (docs/decisions/2026-12-20-review-hub-shape.md). DEV ONLY. Everything is rolled back; the function it tests is
-- created inside the transaction, so nothing here is a migration. Run it as one call:  node scripts/run-harness.mjs supabase/harness/rvhub_waiting_counts_harness.sql
-- It proves: (A) every queue's rule equals the number its own screen reads, as a login holding the cards, (B) a login in the shelter holding
-- NO card gets the same numbers while its direct reads stay at 0 and the card-gated text queue is still refused, (C) another shelter, a login with
-- no role and anon get nothing, (D) the function returns only (queue, waiting). Seeded rows (a held file, a waiting photo, a public text row, a proposed label) show
-- the rules count non-zero things too.
begin;
create or replace function private.waiting_counts_for(p_shelter uuid)
  returns table (queue text, waiting integer)
  language plpgsql stable security definer set search_path = public
as $fn$
declare
  l record; v_sql text; v_has_shelter boolean;
  v_missing integer := 0; v_proposed integer := 0; v_stale integer := 0; r record;
begin
  return query
  select 'photos.residents'::text, (select count(*)::int from attachments a where a.shelter_id = p_shelter and a.owner_type = 'resident' and a.approved_at is null and a.private_only_at is null)
  union all select 'photos.who', (select count(*)::int from pending_photos x where x.shelter_id = p_shelter)
  union all select 'photos.events', (select count(*)::int from attachments a where a.shelter_id = p_shelter and a.owner_type = 'event' and a.approved_at is null and a.private_only_at is null)
  union all select 'photos.projects', (select count(*)::int from attachments a where a.shelter_id = p_shelter and a.owner_type = 'project' and a.approved_at is null and a.private_only_at is null)
  union all select 'website.drafts', (select count(*)::int from website_drafts x where x.shelter_id = p_shelter)
  union all select 'text.review',
      (select count(*)::int from residents x where x.shelter_id = p_shelter and x.text_approval is null and x.is_public_visible)
    + (select count(*)::int from adoption_updates x where x.shelter_id = p_shelter and x.text_approval is null and x.share_publicly)
    + (select count(*)::int from appeals x where x.shelter_id = p_shelter and x.text_approval is null and x.published and x.status <> 'draft')
    + (select count(*)::int from fundraising_events x where x.shelter_id = p_shelter and x.text_approval is null and x.published)
    + (select count(*)::int from project_folders x where x.shelter_id = p_shelter and x.text_approval is null and x.is_public)
    + (select count(*)::int from desexing_drives x where x.shelter_id = p_shelter and x.text_approval is null and x.status in ('open', 'cancelled'))
  union all select 'medical.triage', (select count(*)::int from medical_inbox x where x.shelter_id = p_shelter and x.filed_at is null and x.set_aside_at is null)
  union all select 'bills.review', (select count(*)::int from bills_inbox x where x.shelter_id = p_shelter and x.bill_id is null and x.rejected_at is null and not x.is_slip)
  union all select 'bills.slips', (select count(*)::int from bills_inbox x where x.shelter_id = p_shelter and x.bill_id is null and x.rejected_at is null and x.is_slip)
  union all select 'bills.no_supplier', (select count(*)::int from bills x where x.shelter_id = p_shelter and x.supplier_id is null and x.no_name_on_receipt = false and x.voided_at is null)
  union all select 'files.held', (select count(*)::int from held_files x where x.shelter_id = p_shelter and x.filed_at is null)
  union all select 'uploads.staged', (select count(*)::int from document_uploads x where x.shelter_id = p_shelter and x.recorded_at is null and x.discarded_at is null)
  union all select 'receipts.not_on_drive', (select count(*)::int from donation_receipts x where x.shelter_id = p_shelter and x.voided_at is null and x.drive_file_id is null)
  union all select 'adoption.news', (select count(*)::int from adoption_update_submissions x where x.shelter_id = p_shelter and x.state in ('new', 'quarantined'))
  union all select 'documents.awaiting', (select count(*)::int from records_awaiting_document x where x.shelter_id = p_shelter)
  -- Named overlaps, so a roll-up never adds one piece of work twice. The hub ignores keys that start with overlap.
  union all select 'overlap.bill_no_supplier_and_no_file', (select count(*)::int from bills b where b.shelter_id = p_shelter and b.supplier_id is null and b.no_name_on_receipt = false and b.voided_at is null
       and exists (select 1 from records_awaiting_document a where a.shelter_id = p_shelter and a.record_id = b.id and a.record_type in ('bill_typed', 'bill_delivery', 'bill_maintenance')))
  union all select 'overlap.profile_photo_and_photo_waiting', (select count(*)::int from records_awaiting_document a where a.shelter_id = p_shelter and a.record_type = 'resident_photo'
       and exists (select 1 from attachments t where t.shelter_id = p_shelter and t.owner_type = 'resident' and t.owner_id = a.record_id and t.approved_at is null and t.private_only_at is null));

  -- Translations: the prose rows of this shelter (the product site's own words, platform_content, belong to no shelter), then every registered label table.
  select count(*) filter (where t.status in ('pending', 'draft')), count(*) filter (where t.status = 'stale')
    into v_missing, v_stale
    from translations t where t.shelter_id = p_shelter and t.table_name <> 'platform_content';
  for l in select * from translatable_labels loop
    select exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = l.table_name and c.column_name = 'shelter_id') into v_has_shelter;
    v_sql := format(
      'select count(*) filter (where nullif(btrim(x.labels -> %2$L ->> ''th''), '''') is null and d.labels ->> ''th'' is null and not %3$L::boolean) as m,
              count(*) filter (where d.labels ->> ''th'' is not null) as p,
              count(*) filter (where nullif(btrim(x.labels -> %2$L ->> ''th''), '''') is not null and s.source_text is distinct from x.%4$I) as s
         from %5$I x
         left join label_sources s on s.table_name = %1$L and s.row_id = x.id::text and s.column_name = %2$L
         left join label_drafts d on d.table_name = %1$L and d.row_id = x.id::text and d.column_name = %2$L
        where nullif(btrim(x.%4$I), '''') is not null %6$s',
      l.table_name, l.column_name, l.optional, l.column_name, l.table_name,
      case when v_has_shelter then format('and (x.shelter_id is null or x.shelter_id = %L::uuid)', p_shelter) else '' end);
    execute v_sql into r;
    v_missing := v_missing + r.m; v_proposed := v_proposed + r.p; v_stale := v_stale + r.s;
  end loop;
  return query values ('translations.missing', v_missing), ('translations.proposed', v_proposed), ('translations.stale', v_stale);
end $fn$;
revoke all on function private.waiting_counts_for(uuid) from public, anon, authenticated;

-- The hub's one read. The gate is the hub card: a login holding hub.waiting sees EVERY queue's number, past the card that governs acting on it
-- (Lutan, 2026-12-19: the number only, on this hub only). Admin passes has_permission() as everywhere. The shelter is the caller's own.
create or replace function public.waiting_counts()
  returns table (queue text, waiting integer)
  language sql stable security definer set search_path = public
as $fn$
  select w.queue, w.waiting
    from private.waiting_counts_for(current_shelter_id()) w
   where current_shelter_id() is not null
     and coalesce((select has_permission('hub.waiting')), false);
$fn$;
revoke all on function public.waiting_counts() from public, anon;
grant execute on function public.waiting_counts() to authenticated, service_role;
do $s$
declare a uuid; zid uuid; zcol text;
begin
  select id into a from shelters where key='lanna';
  insert into drive_holding (shelter_id, disconnected_since) values (a, now()) on conflict (shelter_id) do update set disconnected_since = now();
  insert into held_files (shelter_id, inbox, platform_file_id, size_bytes, file_name) values (a,'bills','h-rvhub',1,'h.pdf'),(a,'bills','h-rvhub2',1,'h2.pdf');
  insert into pending_photos (shelter_id, drive_file_id, file_name, uploaded_by) values (a,'h-rvhub','h.jpg',(select id from auth.users limit 1));
  update residents set text_approval = null, is_public_visible = true where id = (select id from residents where shelter_id=a order by id limit 1);
  select t.column_name into zcol from translatable_labels t where t.table_name='zones' limit 1;
  select id into zid from zones where shelter_id=a limit 1;
  insert into label_drafts (shelter_id, table_name, row_id, column_name, text_th, labels, source_text, proposed_at) values (a,'zones',zid::text,zcol,'x','{"th":"x"}','src',now());
end $s$;
do $h$
declare
  a uuid; u uuid := gen_random_uuid(); rid uuid; act text; t record; v int; rep text;
begin
  select id into a from shelters where key = 'lanna';
  insert into auth.users (id, email) values (u, 'h-rvhub@example.invalid');
  insert into roles (key, name, kind, shelter_id) values ('h_rvhub', 'h', 'custom', a) returning id into rid;
  foreach act in array array['photos.approve','website.approve','text.approve','medical.triage','bills.all','bills.record','donation.receipt','resident.adoption_news','translations.view','translations.manage','medical.visits','medical.blood_tests','resident.record','photos.resident_add','bills.correct'] loop
    insert into role_permissions (role_id, activity, level, shelter_id) values (rid, act, 2, a);
  end loop;
  insert into user_roles (user_id, role_id, shelter_id) values (u, rid, a);
  create temp table _scr (k text, screen int);
  grant all on _scr to public;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  set local role authenticated;
  insert into _scr select 'photos.residents', count(*) from attachments where owner_type='resident' and approved_at is null and private_only_at is null;
  insert into _scr select 'photos.who', count(*) from pending_photos;
  insert into _scr select 'photos.events', count(*) from attachments where owner_type='event' and approved_at is null and private_only_at is null;
  insert into _scr select 'photos.projects', count(*) from attachments where owner_type='project' and approved_at is null and private_only_at is null;
  insert into _scr select 'website.drafts', count(*) from website_drafts;
  begin insert into _scr select 'text.review', count(*) from text_review_queue(); exception when others then insert into _scr values ('text.review', -1); end;
  insert into _scr select 'medical.triage', count(*) from medical_inbox where filed_at is null and set_aside_at is null;
  insert into _scr select 'bills.review+slips', count(*) from bills_inbox where bill_id is null and rejected_at is null;
  insert into _scr select 'bills.slips', count(*) from bills_inbox where bill_id is null and rejected_at is null and is_slip;
  insert into _scr select 'bills.no_supplier', count(*) from bills where supplier_id is null and no_name_on_receipt = false and voided_at is null;
  insert into _scr select 'uploads.staged', count(*) from document_uploads where recorded_at is null and discarded_at is null;
  insert into _scr select 'receipts.not_on_drive', count(*) from donation_receipts where voided_at is null and drive_file_id is null;
  insert into _scr select 'adoption.news', count(*) from adoption_update_submissions where state in ('new','quarantined');
  insert into _scr select 'documents.awaiting', count(*) from records_awaiting_document;
  insert into _scr select 'translations.prose.missing', count(*) from translation_queue where table_name <> 'platform_content' and status in ('pending','draft');
  insert into _scr select 'translations.prose.stale', count(*) from translation_queue where table_name <> 'platform_content' and status = 'stale';
  begin insert into _scr select 'files.held(summary,admin only)', coalesce((select waiting from held_files_summary()), -1); exception when others then insert into _scr values ('files.held', -2); end;
  reset role;
end $h$;
do $t$
declare
  a uuid; b uuid; u_none uuid := gen_random_uuid(); u_hub uuid := gen_random_uuid(); u_q uuid := gen_random_uuid(); u_both uuid := gen_random_uuid();
  r_hub uuid; r_q uuid; r_both uuid; t0 timestamptz; ms numeric;
begin
  select id into a from shelters where key = 'lanna';
  select id into b from shelters where key = 'test-shelter-2';
  insert into permission_activities (key, kind, area, sort) values ('hub.waiting', 'yesno', 'operations', 900) on conflict (key) do nothing;
  insert into auth.users (id, email) values (u_none, 'h-rvhub-none@example.invalid'), (u_hub, 'h-rvhub-hub@example.invalid'), (u_q, 'h-rvhub-q@example.invalid'), (u_both, 'h-rvhub-both@example.invalid');
  insert into roles (key, name, kind, shelter_id) values ('h_rvhub_hub', 'h', 'custom', a) returning id into r_hub;
  insert into roles (key, name, kind, shelter_id) values ('h_rvhub_q', 'h', 'custom', a) returning id into r_q;
  insert into roles (key, name, kind, shelter_id) values ('h_rvhub_both', 'h', 'custom', a) returning id into r_both;
  insert into role_permissions (role_id, activity, level, shelter_id) values (r_hub, 'hub.waiting', 2, a), (r_q, 'photos.approve', 2, a), (r_both, 'hub.waiting', 2, a), (r_both, 'photos.approve', 2, a);
  insert into user_roles (user_id, role_id, shelter_id) values (u_hub, r_hub, a), (u_q, r_q, a), (u_both, r_both, a);
  create temp table _rep (k text, v text); grant all on _rep to public;
  create temp table _exp as select * from private.waiting_counts_for(a);
  grant select on _exp to public;

  -- T1 a login holding ONLY the hub card (no queue card at all)
  perform set_config('request.jwt.claims', json_build_object('sub', u_hub, 'role', 'authenticated')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  set local role authenticated;
  create temp table _t1 as select * from public.waiting_counts();
  insert into _rep select 'T1 hub-card-only login: rows / equal to the internal answer', (select count(*) from _t1) || ' / ' || (not exists (select * from _t1 except select * from _exp) and not exists (select * from _exp except select * from _t1));
  insert into _rep select 'T1 same login reads the queues directly: bills_inbox / pending_photos / attachments (RLS, must be 0)', (select count(*) from bills_inbox) || ' / ' || (select count(*) from pending_photos) || ' / ' || (select count(*) from attachments);
  begin perform count(*) from text_review_queue(); insert into _rep values ('T1 same login calls text_review_queue()', 'ALLOWED (wrong)'); exception when others then insert into _rep values ('T1 same login calls text_review_queue()', 'refused: ' || sqlstate); end;
  -- T2 the same login with the OTHER shelter's header
  perform set_config('request.headers', json_build_object('x-shelter-id', b)::text, true);
  insert into _rep select 'T2 same login, other shelter header: rows', count(*)::text from public.waiting_counts();
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  -- T3 a login with no role anywhere
  perform set_config('request.jwt.claims', json_build_object('sub', u_none, 'role', 'authenticated')::text, true);
  insert into _rep select 'T3 login with no role: rows', count(*)::text from public.waiting_counts();
  -- T3b a login holding a queue card (photos.approve) but NOT the hub card: the hub card governs the hub
  perform set_config('request.jwt.claims', json_build_object('sub', u_q, 'role', 'authenticated')::text, true);
  insert into _rep select 'T3b queue card without the hub card: rows', count(*)::text from public.waiting_counts();
  -- T5 hub card + a queue card: the same numbers (a card changes the lock, never the number)
  perform set_config('request.jwt.claims', json_build_object('sub', u_both, 'role', 'authenticated')::text, true);
  insert into _rep select 'T5 hub card + photos.approve: rows / equal to T1', (select count(*) from public.waiting_counts()) || ' / ' || (not exists (select * from public.waiting_counts() except select * from _t1) and not exists (select * from _t1 except select * from public.waiting_counts()));
  t0 := clock_timestamp(); perform * from public.waiting_counts(); ms := extract(milliseconds from clock_timestamp() - t0);
  insert into _rep values ('T9 one call, milliseconds', round(ms)::text);
  reset role;
  -- T4 anon is refused by the grant
  set local role anon;
  begin perform * from public.waiting_counts(); insert into _rep values ('T4 anon call', 'ALLOWED (wrong)'); exception when others then insert into _rep values ('T4 anon call', 'refused: ' || sqlstate); end;
  reset role;
  insert into _rep select 'T7 result columns', pg_get_function_result('public.waiting_counts()'::regprocedure);
  insert into _rep select 'T7 owner / security definer / grantees', pg_get_userbyid(proowner) || ' / ' || prosecdef || ' / ' || coalesce(proacl::text, 'null') from pg_proc where oid = 'public.waiting_counts()'::regprocedure;
  insert into _rep select 'T7 internal fn grantees', coalesce(proacl::text, 'null') from pg_proc where oid = 'private.waiting_counts_for(uuid)'::regprocedure;
end $t$;
-- Restated #hrsix: this used to END with a report table and assert nothing, so the runner (it passes only on HARNESS OK) always failed it.
-- Now it asserts. The screen counts bills.review and bills.slips as one queue ('bills.review+slips'); the hub function keeps them apart.
do $z$
declare bad text; scr int; wt int; rv text;
begin
  select string_agg(s.k || ': screen ' || s.screen || ' <> waiting ' || f.waiting, '; ') into bad
    from _scr s join _exp f on f.queue = s.k where s.screen is distinct from f.waiting;
  if bad is not null then raise exception 'HARNESS FAIL screen and What is waiting disagree: %', bad; end if;
  select screen::int into scr from _scr where k = 'bills.review+slips';
  select coalesce(sum(waiting),0)::int into wt from _exp where queue in ('bills.review', 'bills.slips');
  if scr is distinct from wt then raise exception 'HARNESS FAIL bills.review+slips screen % <> review + slips waiting %', scr, wt; end if;
  select r.v into rv from _rep r where k like 'T1 hub-card-only login: rows%';
  if rv is null or rv not like '% / true' then raise exception 'HARNESS FAIL hub-card login differs from the internal answer: %', rv; end if;
  select string_agg(r.k || '=' || r.v, '; ') into bad from _rep r
   where (r.k like 'T2 %' or r.k like 'T3 login%' or r.k like 'T3b %') and r.v <> '0';
  if bad is not null then raise exception 'HARNESS FAIL rows where none are allowed: %', bad; end if;
  select string_agg(r.k || '=' || r.v, '; ') into bad from _rep r where r.k like 'T1 same login reads%' and r.v <> '0 / 0 / 0';
  if bad is not null then raise exception 'HARNESS FAIL hub card alone read a queue directly: %', bad; end if;
  if not exists (select 1 from _rep where k = 'T4 anon call' and v like 'refused%') then raise exception 'HARNESS FAIL anon was not refused'; end if;
  select r.v into rv from _rep r where k like 'T5 %';
  if rv is null or rv not like '% / true' then raise exception 'HARNESS FAIL a queue card changed the numbers: %', rv; end if;
  raise exception 'HARNESS OK rvhub waiting counts: screen = What is waiting, locks hold';
end $z$;
rollback;
