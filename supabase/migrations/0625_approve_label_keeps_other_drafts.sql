-- consumer: src/app/management/translations/actions.ts (Save & approve)
-- #mulng t12. approve_label_th removed the whole label_drafts row, losing another language's waiting draft. Body is 0509's (0576 only granted rls_definer access; owner kept by create or replace); only the cleanup differs.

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

