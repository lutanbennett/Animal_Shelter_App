-- consumer: worker/translations.mjs
--
-- #mulng t8. Label drafting for any listed language. The two Thai-named functions take a language:
--   label_translations_for(p_lang)  = label_translations() (0591) reading labels -> p_lang
--   propose_label(p_lang, ...)      = propose_label_th() (0509, shelter stamping 0408) writing labels -> p_lang
-- Same card checks (translations.view / translations.manage Read; translations.propose), same shelter scoping, same owners and grants.
-- A language is a short code (en refused when proposing); the code is only ever a jsonb key or a quoted literal.
-- Columns keep their Thai names (text_th, draft_text_th, th_column): they carry the asked language's text, and status is judged for it.
-- label_translations() and propose_label_th() stay as thin wrappers over language 'th' until every caller has moved (see the decision file).
-- To undo, in a new file: drop the two new functions and re-create the wrappers from 0591 and 0509.

-- One draft row per label still (primary key unchanged): its labels object now holds one entry per language, and text_th, the Thai copy, may be empty.
alter table label_drafts alter column text_th drop not null;

drop function if exists public.label_translations_for(text);
create or replace function public.label_translations_for(p_lang text)
returns table (
  table_name text, row_id text, column_name text, th_column text, label_group text, optional boolean,
  source_text text, text_th text, seen_source_text text, status text, draft_text_th text, draft_source_text text,
  draft_proposed_at timestamptz, draft_proposed_by uuid, draft_proposed_by_name text
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  l record; v_has_shelter boolean; v_scope text; v_join text;
begin
  if p_lang is null or p_lang !~ '^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$' then
    raise exception 'label.bad_language' using errcode = '22023';
  end if;
  if not ((select has_permission('translations.view')) or (select has_permission('translations.manage', 'read'))) then
    return;
  end if;

  for l in select * from translatable_labels order by translatable_labels.label_group,
                                                   translatable_labels.table_name loop
    select exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = l.table_name and c.column_name = 'shelter_id') into v_has_shelter;
    v_scope := case when v_has_shelter then ' and (x.shelter_id is null or x.shelter_id = public.current_shelter_id() or public.is_trusted_caller())' else '' end;
    v_join := case when v_has_shelter then ' and s.shelter_id is not distinct from x.shelter_id' else '' end;
    return query execute format(
      'select %1$L::text, x.id::text, %2$L::text, %3$L::text, %4$L::text, %5$L::boolean,
              x.%6$I::text, nullif(btrim(x.labels -> %2$L ->> %11$L), '''')::text, s.source_text,
              case
                when nullif(btrim(x.labels -> %2$L ->> %11$L), '''') is null then
                  case when (d.labels ->> %11$L) is not null then ''proposed''
                       when %5$L::boolean then ''as_typed''
                       else ''missing'' end
                when s.source_text is distinct from x.%6$I then ''stale''
                else ''current''
              end,
              (d.labels ->> %11$L)::text, d.source_text, d.proposed_at, d.proposed_by,
              case when d.proposed_by is null then null else (select coalesce(nullif(u.raw_user_meta_data ->> ''full_name'', ''''), nullif(u.raw_user_meta_data ->> ''name'', ''''), nullif(split_part(u.email, ''@'', 1), ''''))::text from auth.users u where u.id = d.proposed_by) end
         from %7$I x
         left join label_sources s
           on s.table_name = %1$L and s.row_id = x.id::text and s.column_name = %2$L %8$s
         left join label_drafts d
           on d.table_name = %1$L and d.row_id = x.id::text and d.column_name = %2$L %9$s
        where nullif(btrim(x.%6$I), '''') is not null %10$s',
      l.table_name, l.column_name, l.th_column, l.label_group, l.optional,
      l.column_name, l.table_name, v_join, replace(v_join, 's.', 'd.'), v_scope, p_lang);
  end loop;
end;
$$;
comment on function label_translations_for(text) is
  'label_translations() for one language: every label with its English, its live text in p_lang (labels, 0509), any proposal waiting, and the status (0591 scoping). Same cards as label_translations().';
revoke all on function label_translations_for(text) from public, anon;
grant execute on function label_translations_for(text) to authenticated, service_role;

create or replace function propose_label(p_lang text, p_table text, p_row_id text, p_column text, p_text text)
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
  if p_lang is null or p_lang !~ '^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$' or p_lang = 'en' then
    raise exception 'label.bad_language' using errcode = '22023';
  end if;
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
    update label_drafts set labels = labels - p_lang
     where table_name = p_table and row_id = p_row_id and column_name = p_column;
    delete from label_drafts
     where table_name = p_table and row_id = p_row_id and column_name = p_column and labels = '{}'::jsonb and text_th is null;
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
  values (p_table, p_row_id, p_column, jsonb_build_object(p_lang, v_text), v_english, (select auth.uid()), now(), v_shelter)
  on conflict (table_name, row_id, column_name) do update
    set labels = label_drafts.labels || excluded.labels,
        source_text = excluded.source_text,
        proposed_by = excluded.proposed_by,
        proposed_at = excluded.proposed_at;
  return true;
end;
$$;
comment on function propose_label(text, text, text, text, text) is
  'Proposes a label in p_lang and leaves it waiting (propose_label_th, 0509, for any language). Needs translations.propose. An empty text discards the draft; a row id that does not exist returns false.';
revoke all on function propose_label(text, text, text, text, text) from public, anon;
grant execute on function propose_label(text, text, text, text, text) to authenticated, service_role;

-- Thai wrappers: security invoker, so they hold no access of their own; the card check is in the functions they call.
create or replace function public.label_translations()
returns table (
  table_name text, row_id text, column_name text, th_column text, label_group text, optional boolean,
  source_text text, text_th text, seen_source_text text, status text, draft_text_th text, draft_source_text text,
  draft_proposed_at timestamptz, draft_proposed_by uuid, draft_proposed_by_name text
)
language sql
stable
security invoker
set search_path = public
as $$ select * from public.label_translations_for('th') $$;

create or replace function propose_label_th(p_table text, p_row_id text, p_column text, p_text text)
returns boolean
language sql
security invoker
set search_path = public
as $$ select public.propose_label('th', p_table, p_row_id, p_column, p_text) $$;
revoke all on function label_translations() from public, anon;
grant execute on function label_translations() to authenticated, service_role;
revoke all on function propose_label_th(text, text, text, text) from public, anon;
grant execute on function propose_label_th(text, text, text, text) to authenticated, service_role;

-- Owners (tenancy catalogue rule 2): propose_label_th is owned by rls_definer, so its language form is too; label_translations_for stays postgres like label_translations (it reads auth.users; allow-listed in tenancy-catalogue).
alter function public.propose_label(text, text, text, text, text) owner to rls_definer;
