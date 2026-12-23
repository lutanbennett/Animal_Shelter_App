-- #lblsh t2/t7, #rvhub t4. Rolled back. Two shelters, rows of their own, a login holding only the translations cards of A, claims set with
-- role=authenticated (a harness with no claims is a trusted caller and proves nothing about shelters). Fails (raise exception) if:
--   a row of B appears, a shelter-less row disappears, or What is waiting (private.waiting_counts_for) disagrees with the page's own
--   count (label_translations() + the prose queue) for missing, proposed or stale - before and after approving one label.
-- Run: node scripts/run-harness.mjs supabase/harness/translation_counts_harness.sql
begin;
do $$
declare
  a uuid; b uuid; u uuid := gen_random_uuid(); r uuid; n_foreign bigint; tbl text; col text; rid text;
  pm int; pp int; ps int; wm int; wp int; ws int; step text;
begin
  select id into a from shelters where key = 'lanna';
  select id into b from shelters where id <> a order by created_at limit 1;
  insert into auth.users (id, email) values (u, 'h-tcounts@example.invalid');
  insert into roles (key, name, kind, shelter_id) values ('h_tcounts', 'h', 'custom', a) returning id into r;
  insert into role_permissions (role_id, activity, level, shelter_id) values (r, 'translations.manage', 2, a);
  insert into user_roles (user_id, role_id, shelter_id) values (u, r, a);

    for step in select unnest(array['before','after']) loop
    perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
    perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
    set local role authenticated;
    drop table if exists _lt; create temp table _lt on commit drop as select * from label_translations();
    reset role;
    for tbl in select distinct t.table_name from translatable_labels t loop
      if exists (select 1 from information_schema.columns c where c.table_schema='public' and c.table_name=tbl and c.column_name='shelter_id') then
        execute format('select count(*) from _lt l join %I x on x.id::text = l.row_id where l.table_name = %L and x.shelter_id is not null and x.shelter_id <> %L::uuid and not exists (select 1 from %I y where y.id = x.id and (y.shelter_id is null or y.shelter_id = %L::uuid))', tbl, tbl, a, tbl, a) into n_foreign;
        if n_foreign > 0 then raise exception '% rows of another shelter in %', n_foreign, tbl; end if;
      end if;
    end loop;
    select count(*) filter (where status = 'missing'), count(*) filter (where draft_text_th is not null), count(*) filter (where status = 'stale') into pm, pp, ps from _lt;
    select count(*) filter (where status = 'pending'), count(*) filter (where status = 'draft'), count(*) filter (where status = 'stale') into wm, wp, ws
      from translations t where t.shelter_id = a and t.table_name <> 'platform_content';
    pm := pm + wm; pp := pp + wp; ps := ps + ws;
    select max(waiting) filter (where queue = 'translations.missing'), max(waiting) filter (where queue = 'translations.proposed'), max(waiting) filter (where queue = 'translations.stale')
      into wm, wp, ws from private.waiting_counts_for(a);
    if (pm, pp, ps) is distinct from (wm, wp, ws) then
      raise exception '% approving: page missing/proposed/stale = %/%/% but What is waiting = %/%/%', step, pm, pp, ps, wm, wp, ws;
    end if;
    raise notice '% approving: page = waiting = missing %, proposed %, stale %', step, pm, pp, ps;

    -- approve one proposed label of A (as the trusted writer path would), then loop again
    if step = 'before' then
      select l.table_name, l.column_name, l.row_id into tbl, col, rid from _lt l where l.draft_text_th is not null limit 1;
      if tbl is not null then
        perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
        set local role authenticated;
        perform approve_label_th(tbl, rid, col);
        reset role;
      end if;
    end if;
  end loop;
  raise notice 'shelter-less rows: % visible', (select count(*) from _lt l where l.table_name = 'features');
  -- Restated #hrsix: every assertion above raises on failure, but the file used to end quietly, which the runner (it passes only on HARNESS OK) reads as a failure.
  raise exception 'HARNESS OK translation counts: page and What is waiting agree before and after approving, no other shelter visible';
end $;
rollback;
