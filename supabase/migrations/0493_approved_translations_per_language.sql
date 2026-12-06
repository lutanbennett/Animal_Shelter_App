-- consumer: src/lib/translations/localize.ts, src/lib/site/product-content.ts, src/app/enclosures/page.tsx
-- #mulng, the READ half of 0490. approved_translations() built `{column: {lang, text}}` with
-- jsonb_object_agg keyed by column alone, so once a field has two approved target languages
-- (0490 allows it) one silently replaces the other. Measured on dev 2026-12-06 with Thai and
-- Vietnamese both approved for one resident field: the result held ONLY the Vietnamese entry.
-- It now builds `{column: {<lang>: text}}`, one entry per language, so a reader asks for its own.
-- Every public_* view calls this one function, so no view is edited. No language is added.
-- Old code reading `.lang` on the new shape finds nothing and shows the original (widen, never narrow).

create or replace function private.approved_translations(p_table text, p_row uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_object_agg(c.column_name, c.by_lang)
    from (
      select t.column_name,
             jsonb_object_agg(t.target_lang, t.text) as by_lang
        from translations t
       where t.table_name = p_table
         and t.row_id = p_row
         and t.status = 'approved'
       group by t.column_name
    ) c;
$$;

revoke execute on function private.approved_translations(text, uuid) from public;
grant execute on function private.approved_translations(text, uuid) to anon, authenticated, service_role;

comment on function private.approved_translations(text, uuid) is
  'Approved translations of one row for the public_* views only: {column: {lang: text}} (0493), one entry per target language. In `private` so the Data API cannot call it: it is security definer and answers for any row id (0082).';
