-- consumer: src/lib/translations/labels.ts, src/app/management/translations/TranslationQueue.tsx, worker/translations.mjs
--
-- #mulng, migration 2 of 3. The SQL callers of the Thai label columns move onto `labels jsonb` (0506):
--   set_label_th / approve_label_th   write labels -> <english column> -> 'th' (0506's aa_labels_sync copies it down to `_th`)
--   propose_label_th                   writes label_drafts.labels ->> 'th' (a new trigger copies it down to text_th)
--   label_translations()               reads the live Thai from labels and the draft from label_drafts.labels
--   record_label_sources()             reads the live Thai from labels; a spent draft is matched on label_drafts.labels
-- Signatures, return columns, cards and refusal keys are all unchanged, so no caller in src/ or worker/ has to change for this file.
--
-- label_drafts.labels is {"th": "..."} (the column is implicit: it is the row's), kept equal to text_th in BOTH directions by
-- aa_label_drafts_sync, text_th winning when both changed, exactly as 0506 does for the label tables. One draft per label stays
-- (primary key unchanged): a draft per language is a later change, with the third language itself.
--
-- 0506's two-way equality is untouched; this file adds none to the 24 tables. No view reads label_drafts or the `_th` callers.
-- Re-runnable. To undo, in a new file: restore the 0339/0397/0408/0366 bodies, drop trigger aa_label_drafts_sync, drop column labels.

alter table label_drafts add column if not exists labels jsonb not null default '{}';
comment on column label_drafts.labels is 'The proposal as {"th": "..."}, kept equal to text_th both ways until text_th is dropped (0509). Callers read this one.';

update label_drafts set labels = jsonb_build_object('th', text_th) where (labels ->> 'th') is distinct from text_th;

create or replace function private.sync_label_draft_th()
returns trigger
language plpgsql
as $$
declare
  o jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) else '{}'::jsonb end;
  lab_old text := coalesce(o -> 'labels', '{}'::jsonb) ->> 'th';
  lab_new text := coalesce(new.labels, '{}'::jsonb) ->> 'th';
begin
  if new.text_th is distinct from (o ->> 'text_th') then
    new.labels := jsonb_set(coalesce(new.labels, '{}'::jsonb), array['th'], to_jsonb(new.text_th));
  elsif lab_new is distinct from lab_old then
    new.text_th := lab_new;
  end if;
  return new;
end $$;

drop trigger if exists aa_label_drafts_sync on label_drafts;
create trigger aa_label_drafts_sync before insert or update on label_drafts
  for each row execute function private.sync_label_draft_th();

-- One place that sets one language of one label inside a `labels` object; null removes it.
create or replace function private.labels_with(p_labels jsonb, p_col text, p_lang text, p_text text)
returns jsonb
language sql
immutable
as $$
  select case
    when p_text is null then
      case when jsonb_typeof(coalesce(p_labels, '{}'::jsonb) -> p_col) = 'object'
           then coalesce(p_labels, '{}'::jsonb) #- array[p_col, p_lang] else coalesce(p_labels, '{}'::jsonb) end
    else jsonb_set(coalesce(p_labels, '{}'::jsonb), array[p_col],
           (case when jsonb_typeof(coalesce(p_labels, '{}'::jsonb) -> p_col) = 'object' then p_labels -> p_col else '{}'::jsonb end)
           || jsonb_build_object(p_lang, p_text))
  end
$$;

-- ---------------------------------------------------------------------------
create or replace function set_label_th(p_table text, p_row_id text, p_column text, p_text text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_th_column text;
  v_count integer;
begin
  if not (select has_permission('translations.manage')) then
    raise exception 'label.translate_not_allowed' using errcode = '42501';
  end if;

  select l.th_column into v_th_column
    from translatable_labels l
   where l.table_name = p_table and l.column_name = p_column;
  if v_th_column is null then
    raise exception 'label.not_translatable' using errcode = '22023',
      detail = json_build_object('table', p_table, 'column', p_column)::text;
  end if;

  execute format('update %I set labels = private.labels_with(labels, %L, ''th'', $1) where id::text = $2', p_table, p_column)
    using nullif(btrim(p_text), ''), p_row_id;
  get diagnostics v_count = row_count;
  return v_count > 0;
end;
$$;
comment on function set_label_th(text, text, text, text) is
  'Sets one Thai label registered in translatable_labels (0166). Writes labels (0509); the `_th` column follows by trigger. For translations.manage. Refuses with a key (0339), worded by the app.';
revoke all on function set_label_th(text, text, text, text) from public, anon;
grant execute on function set_label_th(text, text, text, text) to authenticated, service_role;

-- ---------------------------------------------------------------------------
create or replace function propose_label_th(p_table text, p_row_id text, p_column text, p_text text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_th_column text;
  v_text text;
  v_english text;
  v_rows bigint;
  v_shelter uuid;
begin
  if not (select has_permission('translations.propose')) then
    raise exception 'label.propose_not_allowed' using errcode = '42501';
  end if;

  select l.th_column into v_th_column
    from translatable_labels l
   where l.table_name = p_table and l.column_name = p_column;
  if v_th_column is null then
    raise exception 'label.not_translatable' using errcode = '22023',
      detail = json_build_object('table', p_table, 'column', p_column)::text;
  end if;

  v_text := nullif(btrim(p_text), '');
  if v_text is null then
    delete from label_drafts
     where table_name = p_table and row_id = p_row_id and column_name = p_column;
    return true;
  end if;

  execute format('select count(*) from %I x where x.id::text = $1', p_table)
    into v_rows using p_row_id;
  if v_rows = 0 then
    return false;
  end if;

  execute format('select x.%I::text from %I x where x.id::text = $1', p_column, p_table)
    into v_english using p_row_id;

  if exists (select 1 from information_schema.columns c
              where c.table_schema = 'public' and c.table_name = p_table and c.column_name = 'shelter_id') then
    execute format('select x.shelter_id from %I x where x.id::text = $1', p_table)
      into v_shelter using p_row_id;
  end if;
  v_shelter := coalesce(v_shelter, current_shelter_id());

  -- Written as labels only: aa_label_drafts_sync fills the NOT NULL text_th before the constraint is checked.
  insert into label_drafts (table_name, row_id, column_name, labels, source_text, proposed_by, proposed_at, shelter_id)
  values (p_table, p_row_id, p_column, jsonb_build_object('th', v_text), v_english, (select auth.uid()), now(), v_shelter)
  on conflict (table_name, row_id, column_name) do update
    set labels = excluded.labels,
        source_text = excluded.source_text,
        proposed_by = excluded.proposed_by,
        proposed_at = excluded.proposed_at;
  return true;
end;
$$;
comment on function propose_label_th(text, text, text, text) is
  'Proposes a Thai label and leaves it waiting (0293, row check 0294, own card 0296, shelter 0408). Writes label_drafts.labels (0509), text_th follows by trigger. An empty text discards the draft; a row id that does not exist returns false.';
revoke all on function propose_label_th(text, text, text, text) from public, anon;
grant execute on function propose_label_th(text, text, text, text) to authenticated, service_role;

-- ---------------------------------------------------------------------------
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

  delete from label_drafts
   where table_name = p_table and row_id = p_row_id and column_name = p_column;
  return v_count > 0;
end;
$$;
comment on function approve_label_th(text, text, text) is
  'Publishes the proposed Thai onto the row (its labels, 0509) and clears the draft (0293). The text comes from label_drafts, never from an argument. For translations.manage.';
revoke all on function approve_label_th(text, text, text) from public, anon;
grant execute on function approve_label_th(text, text, text) to authenticated, service_role;

-- ---------------------------------------------------------------------------
drop function if exists label_translations();
create or replace function label_translations()
returns table (
  table_name text,
  row_id text,
  column_name text,
  th_column text,
  label_group text,
  optional boolean,
  source_text text,
  text_th text,
  seen_source_text text,
  status text,
  draft_text_th text,
  draft_source_text text,
  draft_proposed_at timestamptz,
  draft_proposed_by uuid,
  draft_proposed_by_name text
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  l record;
begin
  if not ((select has_permission('translations.view')) or (select has_permission('translations.manage', 'read'))) then
    return;
  end if;

  for l in select * from translatable_labels order by translatable_labels.label_group,
                                                   translatable_labels.table_name loop
    return query execute format(
      'select %1$L::text, x.id::text, %2$L::text, %3$L::text, %4$L::text, %5$L::boolean,
              x.%6$I::text, nullif(btrim(x.labels -> %2$L ->> ''th''), '''')::text, s.source_text,
              case
                when nullif(btrim(x.labels -> %2$L ->> ''th''), '''') is null then
                  case when (d.labels ->> ''th'') is not null then ''proposed''
                       when %5$L::boolean then ''as_typed''
                       else ''missing'' end
                when s.source_text is distinct from x.%6$I then ''stale''
                else ''current''
              end,
              (d.labels ->> ''th'')::text, d.source_text, d.proposed_at, d.proposed_by,
              case when d.proposed_by is null then null else (select coalesce(nullif(u.raw_user_meta_data ->> ''full_name'', ''''), nullif(u.raw_user_meta_data ->> ''name'', ''''), nullif(split_part(u.email, ''@'', 1), ''''))::text from auth.users u where u.id = d.proposed_by) end
         from %7$I x
         left join label_sources s
           on s.table_name = %1$L and s.row_id = x.id::text and s.column_name = %2$L
         left join label_drafts d
           on d.table_name = %1$L and d.row_id = x.id::text and d.column_name = %2$L
        where nullif(btrim(x.%6$I), '''') is not null',
      l.table_name, l.column_name, l.th_column, l.label_group, l.optional,
      l.column_name, l.table_name);
  end loop;
end;
$$;
comment on function label_translations() is
  'Every label in translatable_labels with its English, its live Thai (read from labels, 0509), any proposal waiting on it (and the proposer''s name, never an address; 0366), and missing / as_typed / stale / current / proposed. For translations.view or translations.manage Read, and empty for anyone else.';
revoke all on function label_translations() from public, anon;
grant execute on function label_translations() to authenticated, service_role;

-- ---------------------------------------------------------------------------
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
      delete from label_drafts
       where table_name = tg_table_name and row_id = v_row
         and column_name = l.column_name and btrim(labels ->> 'th') = v_th;
    end if;
  end loop;
  return new;
end;
$$;

notify pgrst, 'reload schema';
