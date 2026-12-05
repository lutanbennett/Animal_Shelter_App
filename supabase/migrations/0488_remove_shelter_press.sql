-- consumer: src/app/platform/actions.ts, src/app/platform/ProductAdminPanel.tsx, scripts/remove-shelter.mjs
--
-- #noscr: removing one shelter (scripts/remove-shelter.mjs --clear) becomes a console press. Same shape as 0485: security definer,
-- product administrator at aal2, and two presses.
--   product_admin_count_shelter_removal(shelter)            runs the whole removal, measures it, ROLLS IT BACK, returns the rows per table.
--   product_admin_remove_shelter(shelter, expected_count)   runs the same removal and commits ONLY if exactly expected_count rows went
--                                                           (not counting the two credentials tables, which cascade); any other number
--                                                           raises and the whole call rolls back.
-- Every guard of the script is restated here, not trusted to the caller:
--   * `lanna` is never removed; the shelter must exist and be CLOSED (archived_at set) - the press is drawn on closed cards only.
--   * the tables are read from the catalogue on every call (every public base table with a shelter_id column), never listed.
--   * the shelter's rows and the shelter row go in ONE transaction: all of it or nothing.
--   * audit_log is untouched unless audit_scaffold_shelter() (0463) says the shelter is inert scaffolding; a shelter holding audit
--     history or rows in an AUDITED table (deleting them would write new history) is refused by name. audit_log's append-only
--     trigger is not dropped, disabled or bypassed: its own 0463 exception does the work, for scaffolding only.
-- Additive, re-runnable. TO UNDO: drop function public.product_admin_remove_shelter(uuid, int);
-- drop function public.product_admin_count_shelter_removal(uuid); drop function public.shelter_removal_run(uuid);

create or replace function public.shelter_removal_run(p_shelter uuid)
returns jsonb
language plpgsql
security definer
-- the deletes fire the tables' own triggers, which may call helpers unqualified (see 0485)
set search_path = public, pg_temp
as $$
declare
  v_key text; v_arch timestamptz; v_scaffold boolean;
  v_tables text[]; v_audited text[]; v_blocking text[] := '{}'; v_by jsonb := '{}'; v_total int := 0;
  v_left text[]; v_next text[]; t text; n bigint; v_err text; v_hdr text; v_claims text; v_bad text := '';
begin
  select key, archived_at into v_key, v_arch from public.shelters where id = p_shelter;
  if not found then raise exception 'no such shelter' using errcode = '22023'; end if;
  if v_key = 'lanna' then raise exception 'the live shelter is never removed' using errcode = '22023'; end if;
  if v_arch is null then raise exception 'only a closed shelter can be removed' using errcode = '22023'; end if;
  v_hdr := current_setting('request.headers', true);
  perform set_config('request.headers', json_build_object('x-shelter-id', p_shelter::text)::text, true);
  -- the script runs with no login, so the audit rows its deletes write have a null actor and the shelter stays scaffolding to the end.
  -- A press runs as the product administrator, whose id would be written as the actor and so make the shelter 'real history' halfway
  -- through. These deletes are the system's, not a person's edit: blank the claims for the clear and restore them after (transaction-local).
  v_claims := current_setting('request.jwt.claims', true);

  select array_agg(c.relname::text order by c.relname) into v_tables
    from pg_class c join pg_attribute s on s.attrelid = c.oid and s.attname = 'shelter_id' and not s.attisdropped
   where c.relnamespace = 'public'::regnamespace and c.relkind = 'r';
  foreach t in array v_tables loop
    execute format('select count(*) from public.%I where shelter_id = %L', t, p_shelter) into n;
    if n > 0 and t <> all (array['shelter_calendar_credentials', 'shelter_drive_credentials']) then
      v_blocking := v_blocking || t; v_by := v_by || jsonb_build_object(t, n); v_total := v_total + n::int;
    end if;
  end loop;

  v_scaffold := public.audit_scaffold_shelter(p_shelter) is true;
  select coalesce(array_agg(distinct c.relname::text), '{}') into v_audited
    from pg_trigger g join pg_class c on c.oid = g.tgrelid join pg_proc p on p.oid = g.tgfoid
   where c.relnamespace = 'public'::regnamespace and p.proname = 'record_audit' and not g.tgisinternal;
  if not v_scaffold then
    if 'audit_log' = any (v_blocking) then v_bad := v_bad || 'audit_log (append-only history); '; end if;
    foreach t in array v_blocking loop
      if t = any (v_audited) then v_bad := v_bad || t || ' (audited: deleting writes history); '; end if;
    end loop;
    if v_bad <> '' then
      raise exception 'not scaffolding, so its history stays: %', v_bad using errcode = 'RS002';
    end if;
  end if;

  perform set_config('request.jwt.claims', '', true);
  -- clear in an order found by retry: a delete refused by a foreign key is undone on its own and tried again next pass
  v_left := array(select x from unnest(v_blocking) x where x <> 'audit_log');
  while cardinality(v_left) > 0 loop
    v_next := '{}';
    foreach t in array v_left loop
      begin
        execute format('delete from public.%I where shelter_id = %L', t, p_shelter);
      exception when foreign_key_violation then
        v_next := v_next || t; v_err := sqlerrm;
      end;
    end loop;
    if cardinality(v_next) = cardinality(v_left) then
      raise exception 'rows elsewhere still point at % (%)', array_to_string(v_left, ', '), v_err using errcode = 'RS002';
    end if;
    v_left := v_next;
  end loop;
  if v_scaffold then delete from public.audit_log where shelter_id = p_shelter; end if;
  delete from public.shelters where id = p_shelter and key = v_key;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'shelter delete removed % rows (expected 1)', n using errcode = 'RS002'; end if;
  perform set_config('request.headers', coalesce(v_hdr, ''), true);
  perform set_config('request.jwt.claims', coalesce(v_claims, ''), true);
  return jsonb_build_object('removed', v_total, 'by_table', v_by, 'scaffold', v_scaffold);
end;
$$;
revoke all on function public.shelter_removal_run(uuid) from public, anon, authenticated;

create or replace function public.shelter_removal_gate()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_product_admin() then raise exception 'product admin only' using errcode = '42501'; end if;
  if (select auth.jwt() ->> 'aal') is distinct from 'aal2' then raise exception 'second step (aal2) required' using errcode = '42501'; end if;
end;
$$;
revoke all on function public.shelter_removal_gate() from public, anon, authenticated;

create or replace function public.product_admin_count_shelter_removal(p_shelter uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare v_r jsonb; v_detail text;
begin
  perform public.shelter_removal_gate();
  begin
    v_r := public.shelter_removal_run(p_shelter);
    raise exception 'rehearsal' using errcode = 'RS001', detail = v_r::text; -- undoes the removal; carries the answer out
  exception when sqlstate 'RS001' then
    get stacked diagnostics v_detail = pg_exception_detail;
    return v_detail::jsonb;
  end;
end;
$$;

create or replace function public.product_admin_remove_shelter(p_shelter uuid, p_expected int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare v_r jsonb;
begin
  perform public.shelter_removal_gate();
  v_r := public.shelter_removal_run(p_shelter);
  if (v_r ->> 'removed')::int is distinct from p_expected then
    raise exception 'removed % rows, not the % that were counted; nothing was changed', v_r ->> 'removed', p_expected using errcode = 'RS003';
  end if;
  return v_r;
end;
$$;

revoke all on function public.product_admin_count_shelter_removal(uuid), public.product_admin_remove_shelter(uuid, int) from public, anon;
grant execute on function public.product_admin_count_shelter_removal(uuid), public.product_admin_remove_shelter(uuid, int) to authenticated, service_role;
