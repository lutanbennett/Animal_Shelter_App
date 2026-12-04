-- consumer: src/app/management/translations/actions.ts, src/lib/i18n/dictionaries/en.ts, src/lib/i18n/dictionaries/th.ts
--
-- #ptxlq: 0477's two functions raised English sentences, and a person reads their refusals (scripts/check-sql-refusal-keys.mjs, docs/decisions/2026-11-08-db-refusal-keys-mechanism.md).
-- 0477 is already applied to dev, so it is not edited: this file restates both bodies with keys. Same checks, same SQLSTATEs, same owner (postgres; see 0477 and
-- scripts/lib/tenancy-catalogue.mjs). Additive and re-runnable.

create or replace function public.approve_platform_translation(p_id uuid, p_text text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare n integer;
begin
  if not (select public.has_permission('translations.product')) then
    raise exception 'translation.product_not_allowed' using errcode = '42501';
  end if;
  if nullif(btrim(p_text), '') is null then
    raise exception 'translation.text_required' using errcode = '22023';
  end if;
  update public.translations
     set text = btrim(p_text),
         status = 'approved',
         reviewed_source_text = source_text,
         engine = 'human',
         reviewed_by = (select auth.uid()),
         reviewed_at = now(),
         updated_at = now()
   where id = p_id and table_name = 'platform_content';
  get diagnostics n = row_count;
  return n = 1;
end;
$$;

-- Take a platform translation back to pending, for text wrong enough to be better absent than live (the shelter screen's Clear).
create or replace function public.clear_platform_translation(p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare n integer;
begin
  if not (select public.has_permission('translations.product')) then
    raise exception 'translation.product_not_allowed' using errcode = '42501';
  end if;
  update public.translations
     set text = null, status = 'pending', reviewed_source_text = null, engine = null,
         reviewed_by = null, reviewed_at = null, updated_at = now()
   where id = p_id and table_name = 'platform_content';
  get diagnostics n = row_count;
  return n = 1;
end;
$$;

notify pgrst, 'reload schema';
