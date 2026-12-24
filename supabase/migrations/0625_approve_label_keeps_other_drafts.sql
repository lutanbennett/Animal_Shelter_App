-- consumer: src/app/management/translations/actions.ts (Save & approve)
-- #mulng t12. Also record_label_sources (the trigger that spends a draft when its Thai goes live). approve_label_th removed the whole label_drafts row, losing another language's waiting draft. Body is 0509's (0576 only granted rls_definer access; owner kept by create or replace); only the cleanup differs.

create or replace function approve_label_th(p_table text, p_row_id text, p_column text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_th_column text;
  v_text text;
  v_count integer;
begin
  if not (select has_permission('translations.manage')) then
    raise exception 'label.approve_not_allowed' using errcode = '42501';
  end if;

  select l.th_column into v_th_column
    from translatable_labels l
   where l.table_name = p_table and l.column_name = p_column;
  if v_th_column is null then
    raise exception 'label.not_translatable' using errcode = '22023',
      detail = json_build_object('table', p_table, 'column', p_column)::text;
  end if;

  select d.labels ->> 'th' into v_text
    from label_drafts d
   where d.table_name = p_table and d.row_id = p_row_id and d.column_name = p_column;
  if v_text is null then
    raise exception 'label.no_proposal_waiting' using errcode = '22023',
      detail = json_build_object('table', p_table, 'column', p_column, 'row', p_row_id)::text;
  end if;

  execute format('update %I set labels = private.labels_with(labels, %L, ''th'', $1) where id::text = $2', p_table, p_column)
    using v_text, p_row_id;
  get diagnostics v_count = row_count;

  -- #mulng t12: drop only the approved language; the row goes only when nothing is left (as 0608 does).
  update label_drafts set labels = labels - 'th'
   where table_name = p_table and row_id = p_row_id and column_name = p_column;
  delete from label_drafts
   where table_name = p_table and row_id = p_row_id and column_name = p_column
     and labels = '{}'::jsonb and text_th is null;
  return v_count > 0;
end;
$$;
comment on function approve_label_th(text, text, text) is
  'Publishes the proposed Thai onto the row (its labels, 0509) and clears its Thai from the draft, keeping the waiting drafts of other languages (0625). The text comes from label_drafts, never from an argument. For translations.manage.';
revoke all on function approve_label_th(text, text, text) from public, anon;
grant execute on function approve_label_th(text, text, text) to authenticated, service_role;


-- The trigger that records the live Thai also spent the WHOLE draft row when the Thai went live (0509 body, one block changed).
create or replace function public.record_label_sources()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  l record;
  v_new jsonb;
  v_old jsonb;
  v_row text;
  v_th text;
  v_shelter uuid;
begin
  if tg_op = 'DELETE' then
    v_row := to_jsonb(old) ->> 'id';
    delete from label_sources where table_name = tg_table_name and row_id = v_row;
    delete from label_drafts  where table_name = tg_table_name and row_id = v_row;
    return old;
  end if;

  v_new := to_jsonb(new);
  v_old := case when tg_op = 'UPDATE' then to_jsonb(old) end;
  v_row := v_new ->> 'id';
  v_shelter := coalesce(nullif(v_new ->> 'shelter_id', '')::uuid, public.current_shelter_id());

  for l in select column_name, th_column from translatable_labels where table_name = tg_table_name loop
    -- The source language needs no column here: label_sources.source_text is the registered English column by definition (0509 note).
    v_th := nullif(btrim(v_new -> 'labels' -> l.column_name ->> 'th'), '');
    if v_th is null then
      delete from label_sources
       where table_name = tg_table_name and row_id = v_row and column_name = l.column_name;
    elsif tg_op = 'INSERT'
       or v_th is distinct from nullif(btrim(v_old -> 'labels' -> l.column_name ->> 'th'), '')
       or not exists (select 1 from label_sources s
                       where s.table_name = tg_table_name and s.row_id = v_row
                         and s.column_name = l.column_name) then
      insert into label_sources (table_name, row_id, column_name, source_text, recorded_at, shelter_id)
      values (tg_table_name, v_row, l.column_name, v_new ->> l.column_name, now(), v_shelter)
      on conflict (table_name, row_id, column_name)
        do update set source_text = excluded.source_text, recorded_at = excluded.recorded_at;
    end if;

    if v_th is not null then
      -- #mulng t12: the live Thai spends only the Thai draft; another language's waiting draft stays.
      if exists (select 1 from label_drafts
                  where table_name = tg_table_name and row_id = v_row
                    and column_name = l.column_name and btrim(labels ->> 'th') = v_th) then
        update label_drafts set labels = labels - 'th'
         where table_name = tg_table_name and row_id = v_row and column_name = l.column_name;
        delete from label_drafts
         where table_name = tg_table_name and row_id = v_row and column_name = l.column_name
           and labels = '{}'::jsonb and text_th is null;
      end if;
    end if;
  end loop;
  return new;
end;
$$;

