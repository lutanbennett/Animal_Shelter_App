-- consumer: src/app/platform/actions.ts, src/app/platform/ProductAdminPanel.tsx, scripts/shelter-export.mjs
--
-- #noscr: the keeping wipe of scripts/trial-wipe.mjs (--sample) becomes a console press. Same pattern as 0453: a security definer
-- function, product administrator at aal2 (0419), one transaction. docs/decisions/2026-12-05-trial-sample-wipe-press.md.
--
-- Two presses, because a button has nowhere to put "dry run, then --confirm <count>":
--   product_admin_count_trial_sample_wipe(shelter)            runs the whole delete, measures it, ROLLS IT BACK, returns the
--                                                             count and the rows-per-table, so the console can show "N rows will go".
--   product_admin_wipe_trial_sample(shelter, expected_count)  runs the same delete and commits ONLY if exactly expected_count rows
--                                                             went; any other number raises and the whole call rolls back. If the
--                                                             shelter changed between the two presses it refuses and nothing moves.
-- The script's other guards are kept: a trial shelter only, never `lanna`, a recorded sample must exist, and a row that stays but
-- points at a row that goes (NO ACTION / RESTRICT) stops the wipe before anything is deleted.
--
-- EXPORT FIRST. The script refuses --apply until scripts/shelter-export.mjs has written an encrypted copy. A database function
-- cannot write that file, so the guard moves to a RECORD: shelter-export.mjs inserts a row into trial_export_log when it has
-- written its file, and the wipe press refuses unless that shelter has an unused export from the last 24 hours. The wipe marks it
-- used, so one export covers one wipe. The record says an export was made; it cannot prove the file is readable (the script's
-- --prove does that).
--
-- THE KEEP-AND-CLEAR LINE lives in scripts/lib/keep-and-clear.mjs (KEEP_TABLES) and scripts/lib/trial-shelter.mjs (NEVER_WIPED);
-- trial_wipe_kept_tables() below is a copy, and scripts/trial-wipe-line.test.mjs fails if the two ever differ.
-- Only --sample is a press. --all-but-sample (reuse a sandpit) stays a script: 2026-11-30 decided retire, never reuse.
--
-- Additive and re-runnable. TO UNDO: drop function public.product_admin_wipe_trial_sample(uuid, int);
-- drop function public.product_admin_count_trial_sample_wipe(uuid); drop function public.trial_wipe_sample_run(uuid);
-- drop function public.trial_wipe_check(uuid); drop function public.trial_wipe_kept_tables(); drop table public.trial_export_log;

-- The record. subject_shelter_id, not shelter_id, on purpose: a column of that name makes a table a per-shelter content table to
-- the export, the wipes and the policy checks, and this is a log about a shelter, not the shelter's own content. No policy:
-- nothing but the functions here and the service role reads or writes it.
create table if not exists public.trial_export_log (
  id uuid primary key default gen_random_uuid(),
  subject_shelter_id uuid not null references public.shelters(id) on delete cascade,
  exported_at timestamptz not null default now(),
  rows_exported int not null,
  file_name text,
  used_at timestamptz
);
alter table public.trial_export_log enable row level security;
revoke all on public.trial_export_log from public, anon, authenticated;
grant select, insert, update on public.trial_export_log to service_role; -- the export script writes it; no login reads it

create or replace function public.trial_wipe_kept_tables()
returns text[]
language sql
immutable
set search_path = ''
as $$
  select array['audit_log', 'bill_accounts', 'bill_kinds', 'blood_test_types', 'calendar_sync_state', 'card_features', 'card_grants', 'card_includes', 'clinics', 'diet_ingredients', 'diet_types', 'diets', 'doctor_clinics', 'doctors', 'donation_channels', 'enclosures', 'facility_maps', 'features', 'fixed_outgoings', 'frequency', 'group_origins', 'immunization_types', 'item_unit_conversions', 'label_sources', 'map_room_placements', 'map_rooms', 'medication', 'merch_exchange_rates', 'permission_activities', 'premises', 'procedure_types', 'public_stat_switches', 'receipt_counters', 'retention_runs', 'role_cards', 'role_groups', 'role_permissions', 'roles', 'rounds', 'schema_migrations', 'shelter_calendar_credentials', 'shelter_drive_credentials', 'shelter_hosts', 'site_pages', 'status_alert_checks', 'translatable_fields', 'translatable_labels', 'translations', 'trial_sample_rows', 'units', 'user_roles', 'zones'];
$$;

-- The gate and the refusals shared by both presses.
create or replace function public.trial_wipe_check(p_shelter uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_key text; v_trial boolean; v_arch timestamptz;
begin
  if not public.is_product_admin() then raise exception 'product admin only' using errcode = '42501'; end if;
  if (select auth.jwt() ->> 'aal') is distinct from 'aal2' then raise exception 'second step (aal2) required' using errcode = '42501'; end if;
  select key, is_trial, archived_at into v_key, v_trial, v_arch from public.shelters where id = p_shelter;
  if not found then raise exception 'no such shelter' using errcode = '22023'; end if;
  -- the console request is not scoped to any shelter, and the per-shelter policies would show nothing; scope it to THIS shelter (transaction-local, as 0453 does)
  perform set_config('request.headers', json_build_object('x-shelter-id', p_shelter::text)::text, true);
  if v_key = 'lanna' or v_key !~ '^trial-[a-z0-9]+(-[a-z0-9]+)*$' then raise exception 'only a trial sandpit can be wiped' using errcode = '22023'; end if;
  if not v_trial then raise exception 'this shelter is not a trial' using errcode = '22023'; end if;
  if v_arch is not null then raise exception 'this sandpit is retired' using errcode = '22023'; end if;
  if not exists (select 1 from public.trial_sample_rows where shelter_id = p_shelter) then
    raise exception 'this shelter has no recorded sample, so nothing tells the sample from its own records' using errcode = '22023';
  end if;
end;
$$;
revoke all on function public.trial_wipe_check(uuid) from public, anon, authenticated;

-- The doomed rows of one content table, as a predicate on p_alias: the table's recorded sample rows, scoped by the shelter's id.
create or replace function public.trial_wipe_doomed(p_shelter uuid, p_table text, p_alias text)
returns text
language plpgsql
stable
set search_path = ''
as $f$
declare v_pk text;
begin
  select string_agg(format('%s.%I', p_alias, a.attname), ', ' order by k.ord) into v_pk
    from pg_index i cross join unnest(i.indkey) with ordinality as k(attnum, ord)
    join pg_attribute a on a.attrelid = i.indrelid and a.attnum = k.attnum
   where i.indrelid = ('public.' || quote_ident(p_table))::regclass and i.indisprimary;
  if v_pk is null then return 'false'; end if; -- no-PK tables hold no sample (the seeder asserts it)
  return format('%s.shelter_id = %L and (row(%s))::text in (select r.row_id from public.trial_sample_rows r where r.shelter_id = %L and r.table_name = %L)',
                p_alias, p_shelter, v_pk, p_shelter, p_table);
end $f$;
revoke all on function public.trial_wipe_doomed(uuid, text, text) from public, anon, authenticated;

-- The delete itself, with no gate (called only from the two presses). Returns {removed, by_table}. Raises TW002 naming rows that
-- stay but point at one that goes, before deleting anything.
create or replace function public.trial_wipe_sample_run(p_shelter uuid)
returns jsonb
language plpgsql
security definer
-- not '' like the others: the delete fires the tables' own triggers, and some (enforce_deceased_lock) call helpers unqualified,
-- which resolve through the CALLER's search_path. Everything this function names itself is schema-qualified.
set search_path = public, pg_temp
as $$
declare
  v_content text[]; v_doomed text[] := '{}'; v_edges text[] := '{}'; v_order text[] := '{}'; v_left text[]; v_ready text[];
  v_block text := ''; v_by jsonb := '{}'; v_hdr text; v_bmap jsonb := '{}'; v_before bigint := 0; v_after bigint := 0;
  t text; fk record; n bigint; v_pred text; v_child_goes text;
begin
  -- every shelter-scoped table not on the keep side of the line
  select array_agg(c.relname::text order by c.relname) into v_content
    from pg_class c join pg_attribute s on s.attrelid = c.oid and s.attname = 'shelter_id' and not s.attisdropped
   where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and c.relname::text <> all (public.trial_wipe_kept_tables());

  foreach t in array v_content loop
    execute format('select count(*) from public.%I x where %s', t, public.trial_wipe_doomed(p_shelter, t, 'x')) into n;
    if n > 0 then v_doomed := v_doomed || t; end if;
  end loop;

  -- rows that stay but point at a row that goes
  for fk in
    select cc.relname::text child, pc.relname::text parent, k.confdeltype::text action,
           (select string_agg(format('c.%I = p.%I', ca.attname, pa.attname), ' and ' order by x.o)
              from unnest(k.conkey, k.confkey) with ordinality x(cn, pn, o)
              join pg_attribute ca on ca.attrelid = k.conrelid and ca.attnum = x.cn
              join pg_attribute pa on pa.attrelid = k.confrelid and pa.attnum = x.pn) as on_sql
      from pg_constraint k join pg_class cc on cc.oid = k.conrelid join pg_class pc on pc.oid = k.confrelid
     where k.contype = 'f' and cc.relnamespace = 'public'::regnamespace and pc.relnamespace = 'public'::regnamespace
  loop
    if fk.parent <> all (v_doomed) then continue; end if;
    if fk.child = any (v_doomed) and fk.child <> fk.parent then v_edges := v_edges || (fk.child || '>' || fk.parent); end if;
    v_child_goes := case when fk.child = any (v_content) then public.trial_wipe_doomed(p_shelter, fk.child, 'c') else 'false' end;
    execute format('select count(*) from public.%I c join public.%I p on %s where %s and not (%s)',
                   fk.child, fk.parent, fk.on_sql, public.trial_wipe_doomed(p_shelter, fk.parent, 'p'), v_child_goes) into n;
    if n > 0 and fk.action in ('a', 'r') then v_block := v_block || format('%s -> %s: %s; ', fk.child, fk.parent, n); end if;
  end loop;
  if v_block <> '' then
    raise exception 'rows that stay point at rows that go: %', v_block using errcode = 'TW002';
  end if;

  -- children before parents; a cycle keeps its members at the end in name order (the count press finds out if the database accepts it)
  v_left := v_doomed;
  while coalesce(array_length(v_left, 1), 0) > 0 loop
    select coalesce(array_agg(x order by x), '{}') into v_ready from unnest(v_left) x
     where not exists (select 1 from unnest(v_edges) e where split_part(e, '>', 2) = x and split_part(e, '>', 1) = any (v_left) and split_part(e, '>', 1) <> x);
    if coalesce(array_length(v_ready, 1), 0) = 0 then v_ready := (select array_agg(x order by x) from unnest(v_left) x); end if;
    v_order := v_order || v_ready;
    v_left := array(select x from unnest(v_left) x where x <> all (v_ready));
  end loop;

  v_hdr := current_setting('request.headers', true);
  perform set_config('request.headers', json_build_object('x-shelter-id', p_shelter::text)::text, true);
  foreach t in array v_content loop
    execute format('select count(*) from public.%I where shelter_id = %L', t, p_shelter) into n;
    v_bmap := v_bmap || jsonb_build_object(t, n);
    v_before := v_before + n;
  end loop;
  foreach t in array v_order loop
    execute format('delete from public.%I x where %s', t, public.trial_wipe_doomed(p_shelter, t, 'x'));
  end loop;
  foreach t in array v_content loop
    execute format('select count(*) from public.%I where shelter_id = %L', t, p_shelter) into n;
    v_after := v_after + n;
    if (v_bmap ->> t)::bigint - n > 0 then v_by := v_by || jsonb_build_object(t, (v_bmap ->> t)::bigint - n); end if;
  end loop;
  perform set_config('request.headers', coalesce(v_hdr, ''), true);
  return jsonb_build_object('removed', v_before - v_after, 'by_table', v_by);
end;
$$;
revoke all on function public.trial_wipe_sample_run(uuid) from public, anon, authenticated;

create or replace function public.product_admin_count_trial_sample_wipe(p_shelter uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare v_r jsonb; v_detail text;
begin
  perform public.trial_wipe_check(p_shelter);
  begin
    v_r := public.trial_wipe_sample_run(p_shelter);
    raise exception 'rehearsal' using errcode = 'TW001', detail = v_r::text; -- undoes the delete; carries the answer out
  exception when sqlstate 'TW001' then
    get stacked diagnostics v_detail = pg_exception_detail;
    return v_detail::jsonb;
  end;
end;
$$;

create or replace function public.product_admin_wipe_trial_sample(p_shelter uuid, p_expected int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare v_r jsonb; v_export uuid; v_content text[];
begin
  perform public.trial_wipe_check(p_shelter);
  select id into v_export from public.trial_export_log
   where subject_shelter_id = p_shelter and used_at is null and exported_at > now() - interval '24 hours'
   order by exported_at desc limit 1 for update;
  if v_export is null then
    raise exception 'no export of this shelter from the last 24 hours (run scripts/shelter-export.mjs first)' using errcode = 'TW004';
  end if;
  v_r := public.trial_wipe_sample_run(p_shelter);
  if (v_r ->> 'removed')::int is distinct from p_expected then
    raise exception 'removed % rows, not the % that were counted; nothing was changed', v_r ->> 'removed', p_expected using errcode = 'TW003';
  end if;
  select array_agg(c.relname::text) into v_content
    from pg_class c join pg_attribute s on s.attrelid = c.oid and s.attname = 'shelter_id' and not s.attisdropped
   where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and c.relname::text <> all (public.trial_wipe_kept_tables());
  delete from public.trial_sample_rows where shelter_id = p_shelter and table_name = any (v_content);
  update public.trial_export_log set used_at = now() where id = v_export;
  return v_r;
end;
$$;

-- NOT owned by rls_definer, unlike 0453: trial_sample_rows and trial_export_log are row-level-secured with no policy (no login reaches
-- them) and rls_definer does not bypass that, so these functions stay owned by the migration role, which does, exactly as
-- scripts/trial-wipe.mjs runs. What scopes them is the gate above and every statement's shelter_id = p_shelter.

revoke all on function public.product_admin_count_trial_sample_wipe(uuid), public.product_admin_wipe_trial_sample(uuid, int) from public, anon;
grant execute on function public.product_admin_count_trial_sample_wipe(uuid), public.product_admin_wipe_trial_sample(uuid, int) to authenticated, service_role;

revoke all on function public.trial_wipe_kept_tables() from public, anon;
