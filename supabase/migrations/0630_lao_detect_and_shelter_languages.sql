-- consumer: src/app/admin/website/actions.ts, src/app/admin/website/ShelterLanguages.tsx, src/app/admin/website/page.tsx
--
-- #mulng t13, first half (docs/decisions/2026-12-25-lao-settings.md):
--   1. detect_language() tells Lao script (U+0E80-U+0EFF) from Thai and Latin. Same dominance rule as before, three-way:
--      a script that is more than 3x each other script wins; otherwise the script of the first letter. Thai and Latin
--      text give the answers they always did. private.source_language() (0499) is redefined so a Lao text, when the
--      shelter lists lo, is filed as lo.
--   2. set_shelter_languages(text[]) is the one write for a shelter's language list, asked of website.content (the card
--      that already governs the Contact tab). 'en' is always kept, the list is de-duplicated and kept in order.
--      shelters_languages_valid (0490) already allows lo, so no constraint changes.
-- Additive and re-runnable. To undo, in a new file: restore 0056's detect_language and 0499's source_language, drop
-- function set_shelter_languages(text[]).

create or replace function public.detect_language(p_text text)
returns text
language sql
immutable
as $$
  with letters as (
    select
      length(regexp_replace(coalesce(p_text, ''), '[^\u0E00-\u0E7F]', '', 'g')) as thai,
      length(regexp_replace(coalesce(p_text, ''), '[^\u0E80-\u0EFF]', '', 'g')) as lao,
      length(regexp_replace(coalesce(p_text, ''), '[^A-Za-z]', '', 'g')) as latin,
      substring(coalesce(p_text, '') from '[A-Za-z\u0E00-\u0EFF]') as first_letter
  )
  select case
    when lao > 3 * thai and lao > 3 * latin and lao > 0 then 'lo'
    when thai > 3 * latin and thai > 3 * lao then 'th'
    when latin > 3 * thai and latin > 3 * lao then 'en'
    when first_letter ~ '[\u0E80-\u0EFF]' then 'lo'
    when first_letter ~ '[\u0E00-\u0E7F]' then 'th'
    else 'en'
  end
  from letters
$$;

create or replace function private.source_language(p_text text, p_shelter uuid)
returns text
language plpgsql
stable
set search_path to 'public'
as $$
declare
  v_langs text[] := coalesce((select s.languages from public.shelters s where s.id = p_shelter),
                             array['en','th']::text[]);
  v_author text := nullif(current_setting('request.headers', true), '')::json ->> 'x-author-lang';
  v_found text := public.detect_language(p_text);
begin
  if v_found = 'th' then
    return 'th';
  end if;
  if v_found = 'lo' and 'lo' = any (v_langs) then
    return 'lo';
  end if;
  if v_author <> 'th' and v_author = any (v_langs) then
    return v_author;
  end if;
  return coalesce((select l from unnest(v_langs) with ordinality as u(l, i) where l <> 'th' order by i limit 1), 'en');
end;
$$;
revoke all on function private.source_language(text, uuid) from public, anon, authenticated;
grant execute on function private.source_language(text, uuid) to rls_definer;

create or replace function public.set_shelter_languages(p_languages text[])
returns void
language plpgsql security definer
set search_path to 'public'
as $$
declare
  v_langs text[];
begin
  if not coalesce((select has_permission('website.content')), false) then
    raise exception 'languages.not_allowed' using errcode = '42501';
  end if;
  select coalesce(array_agg(l order by first_i), array[]::text[]) into v_langs
    from (select l, min(i) as first_i from unnest(array['en'] || coalesce(p_languages, array[]::text[]))
                                           with ordinality as u(l, i)
           where l ~ '^[a-z]{2,3}$' group by l) d;
  update public.shelters set languages = v_langs where id = public.current_shelter_id();
end;
$$;
revoke all on function public.set_shelter_languages(text[]) from public, anon;
grant execute on function public.set_shelter_languages(text[]) to authenticated, service_role;

-- 3. The read: a login cannot select from shelters, so the list is read through this, asked of the same card.
create or replace function public.get_shelter_languages()
returns text[]
language plpgsql stable security definer
set search_path to 'public'
as $$
begin
  if not coalesce((select has_permission('website.content')), false) then
    raise exception 'languages.not_allowed' using errcode = '42501';
  end if;
  return coalesce((select s.languages from public.shelters s where s.id = public.current_shelter_id()), array['en','th']::text[]);
end;
$$;
revoke all on function public.get_shelter_languages() from public, anon;
grant execute on function public.get_shelter_languages() to authenticated, service_role;

-- Owned by rls_definer like every other card-checked definer function (check-tenancy-migrations rule 2).
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.set_shelter_languages(text[]) owner to rls_definer;
    alter function public.get_shelter_languages() owner to rls_definer;
  end if;
end $$;
notify pgrst, 'reload schema';
