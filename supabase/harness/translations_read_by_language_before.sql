-- Measures what private.approved_translations() does today when ONE field has two approved target languages.
-- begin ... rollback; ends by raising the observation. Run: node scripts/run-harness.mjs <this file>
begin;
do $$
declare r record; v_row uuid; v_col text; v_shelter uuid; v_out jsonb;
begin
  select table_name, column_name into r from translatable_fields where table_name = 'residents' limit 1;
  select id, shelter_id into v_row, v_shelter from residents limit 1;
  v_col := r.column_name;
  delete from translations where table_name = 'residents' and row_id = v_row and column_name = v_col;
  insert into translations (table_name,row_id,column_name,source_lang,target_lang,source_text,text,status,shelter_id)
  values ('residents',v_row,v_col,'en','th','src','TH-text','approved',v_shelter),
         ('residents',v_row,v_col,'en','vi','src','VI-text','approved',v_shelter);
  v_out := private.approved_translations('residents', v_row);
  raise exception 'MEASURED -> %', v_out;
end $$;
rollback;
