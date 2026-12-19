-- Harness for #lblsh t1 (sizing only; no migration). Everything is rolled back. Counts only.
-- Run: node scripts/run-harness.mjs supabase/harness/lblsh_labels_harness.sql
-- A login holding ONLY translations.manage on shelter A, signed in as an authenticated request with A's x-shelter-id header.
begin;
do $$
declare
  a uuid; b uuid; u uuid := gen_random_uuid(); r uuid;
  tbl text; n_all bigint; n_foreign bigint; rep text := '';
  foreign_id text; foreign_tbl text; foreign_col text; ok boolean; v_before text; pass int; col text; lbl text; v_after text;
begin
  select id into a from shelters where key = 'lanna';
  select id into b from shelters where id <> a order by created_at limit 1;
  insert into auth.users (id, email) values (u, 'h-lblsh@example.invalid');
  insert into roles (key, name, kind, shelter_id) values ('h_lblsh', 'h', 'custom', a) returning id into r;
  insert into role_permissions (role_id, activity, level, shelter_id) values (r, 'translations.manage', 2, a);
  insert into user_roles (user_id, role_id, shelter_id) values (u, r, a);

  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  set local role authenticated;
  rep := rep || 'as_shelter=' || a::text || '; trusted=' || is_trusted_caller() || E'\n';

  -- READS: per registered table, rows label_translations() returns vs rows of that table belonging to another shelter
  create temp table _lt on commit drop as select * from label_translations();
  reset role;
  rep := rep || 'owners: ' || (select string_agg(p.proname || '=' || pg_get_userbyid(p.proowner), ', ') from pg_proc p where p.proname in ('label_translations','propose_label_th','approve_label_th','set_label_th')) || E'\n';
  for tbl in select distinct t.table_name from translatable_labels t order by 1 loop
    if exists (select 1 from information_schema.columns c where c.table_schema='public' and c.table_name=tbl and c.column_name='shelter_id') then
      execute format('select count(*) from _lt l join %I x on x.id::text = l.row_id where l.table_name = %L and x.shelter_id is distinct from %L::uuid', tbl, tbl, a) into n_foreign;
      execute format('select count(*) from _lt l join %I x on x.id::text = l.row_id where l.table_name = %L and x.shelter_id is null', tbl, tbl) into n_all;
      rep := rep || format('%s: total=%s foreign=%s noshelter=%s', tbl, (select count(*) from _lt where table_name = tbl), n_foreign, n_all) || E'\n';
    else
      rep := rep || format('%s: total=%s (no shelter_id column)', tbl, (select count(*) from _lt where table_name = tbl)) || E'\n';
    end if;
  end loop;

  -- WRITES: the same three calls on a row of shelter B (foreign) and, as a control, on a row of shelter A (own)
  insert into role_permissions (role_id, activity, level, shelter_id) values (r, 'translations.propose', 2, a);
  for pass in 1..2 loop
    foreign_id := null;
    for tbl, col in select t.table_name, t.column_name from translatable_labels t
       where exists (select 1 from information_schema.columns c where c.table_schema='public' and c.table_name=t.table_name and c.column_name='shelter_id') loop
      execute format('select x.id::text from %I x where x.shelter_id = %L and nullif(btrim(x.%I),'''') is not null limit 1', tbl, case when pass=1 then b else a end, col) into foreign_id;
      exit when foreign_id is not null;
    end loop;
    lbl := case when pass=1 then 'FOREIGN' else 'OWN(control)' end;
    rep := rep || lbl || ' target_found=' || (foreign_id is not null) || E'\n';
    continue when foreign_id is null;
    perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin ok := propose_label_th(tbl, foreign_id, col, 'harness-proposal'); rep := rep || lbl || ' propose returned ' || ok || E'\n';
    exception when others then rep := rep || lbl || ' propose refused: ' || sqlerrm || E'\n'; end;
    begin ok := approve_label_th(tbl, foreign_id, col); rep := rep || lbl || ' approve returned ' || ok || E'\n';
    exception when others then rep := rep || lbl || ' approve refused: ' || sqlerrm || E'\n'; end;
    begin ok := set_label_th(tbl, foreign_id, col, 'harness-direct'); rep := rep || lbl || ' set returned ' || ok || E'\n';
    exception when others then rep := rep || lbl || ' set refused: ' || sqlerrm || E'\n'; end;
    reset role;
    execute format('select labels -> %L ->> ''th'' from %I where id::text = %L and shelter_id = %L order by 1 nulls last limit 1', col, tbl, foreign_id, case when pass=1 then b else a end) into v_after;
    rep := rep || lbl || ' row now carries harness text=' || coalesce(v_after like 'harness-%', false) || ' (th=' || coalesce(v_after,'null') || ', tbl=' || tbl || ', col=' || col || ')' || E'\n';
  end loop;
  reset role;
  raise exception E'HARNESS RESULT\n%', rep;
end $$;
rollback;
