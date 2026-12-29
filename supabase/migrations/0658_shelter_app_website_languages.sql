-- consumer: src/lib/shelter-settings.ts, src/app/platform/actions.ts, src/app/platform/page.tsx, src/app/platform/LanguagesForm.tsx
-- #lngav t1: two language lists per shelter (docs/decisions/2026-12-29-two-language-lists.md).
--   shelters.app_languages / website_languages   which language buttons the app and the public website draw. Both filled from
--                                                shelters.languages, so day one the lists equal the one there was.
--   shelters.languages                           KEPT, as what text is translated into: the union of the two, written by both
--                                                functions below. queue_translations() and source_language() are unchanged.
--   product_admin_shelter_languages() / product_admin_set_shelter_languages()   the CooperJaidee console's read and write.
--   set_shelter_languages() / get_shelter_languages()   the shelter's own card on Website > Contact now sets the website list.
-- English is always in both. Re-runnable: the fill only touches rows still null. Undo (new file): drop the two console
-- functions and the two columns, and restore 0630's two functions.

alter table public.shelters add column if not exists app_languages text[];
alter table public.shelters add column if not exists website_languages text[];

update public.shelters
   set app_languages = coalesce(app_languages, case when 'en' = any (languages) then languages else array['en'] || languages end),
       website_languages = coalesce(website_languages, case when 'en' = any (languages) then languages else array['en'] || languages end)
 where app_languages is null or website_languages is null;

alter table public.shelters alter column app_languages set default array['en','th']::text[];
alter table public.shelters alter column app_languages set not null;
alter table public.shelters alter column website_languages set default array['en','th']::text[];
alter table public.shelters alter column website_languages set not null;

alter table public.shelters drop constraint if exists shelters_app_website_languages_valid;
alter table public.shelters add constraint shelters_app_website_languages_valid check (
  'en' = any (app_languages) and array_to_string(app_languages, ',') ~ '^[a-z]{2,3}(,[a-z]{2,3})*$'
  and 'en' = any (website_languages) and array_to_string(website_languages, ',') ~ '^[a-z]{2,3}(,[a-z]{2,3})*$'
);

-- English first, then the rest in the order given, no repeats, only things shaped like a language code.
create or replace function private.clean_languages(p_languages text[])
returns text[]
language sql immutable
set search_path to 'public'
as $$
  select coalesce(array_agg(l order by first_i), array['en']::text[])
    from (select l, min(i) as first_i
            from unnest(array['en'] || coalesce(p_languages, array[]::text[])) with ordinality as u(l, i)
           where l ~ '^[a-z]{2,3}$' group by l) d
$$;
revoke all on function private.clean_languages(text[]) from public, anon, authenticated;
grant execute on function private.clean_languages(text[]) to rls_definer;

create or replace function public.set_shelter_languages(p_languages text[])
returns void
language plpgsql security definer
set search_path to 'public'
as $$
begin
  if not coalesce((select has_permission('website.content')), false) then
    raise exception 'languages.not_allowed' using errcode = '42501';
  end if;
  update public.shelters
     set website_languages = private.clean_languages(p_languages),
         languages = private.clean_languages(p_languages || app_languages)
   where id = public.current_shelter_id();
end;
$$;
revoke all on function public.set_shelter_languages(text[]) from public, anon;
grant execute on function public.set_shelter_languages(text[]) to authenticated, service_role;

create or replace function public.get_shelter_languages()
returns text[]
language plpgsql stable security definer
set search_path to 'public'
as $$
begin
  if not coalesce((select has_permission('website.content')), false) then
    raise exception 'languages.not_allowed' using errcode = '42501';
  end if;
  return coalesce((select s.website_languages from public.shelters s where s.id = public.current_shelter_id()), array['en','th']::text[]);
end;
$$;
revoke all on function public.get_shelter_languages() from public, anon;
grant execute on function public.get_shelter_languages() to authenticated, service_role;

create or replace function public.product_admin_shelter_languages()
returns table (shelter_id uuid, app_languages text[], website_languages text[])
language sql stable security definer
set search_path to 'public'
as $$
  select s.id, s.app_languages, s.website_languages
    from shelters s where coalesce((select is_product_admin()), false) order by s.created_at, s.id;
$$;
revoke all on function public.product_admin_shelter_languages() from public, anon;
grant execute on function public.product_admin_shelter_languages() to authenticated, service_role;

create or replace function public.product_admin_set_shelter_languages(p_shelter uuid, p_app text[], p_website text[])
returns void
language plpgsql security definer
set search_path to ''
as $$
declare v_hdr text;
begin
  if not public.is_product_admin() then raise exception 'product admin only' using errcode = '42501'; end if;
  if (select auth.jwt() ->> 'aal') is distinct from 'aal2' then raise exception 'second step (aal2) required' using errcode = '42501'; end if;
  if not exists (select 1 from public.shelters where id = p_shelter) then raise exception 'no such shelter' using errcode = '22023'; end if;
  v_hdr := current_setting('request.headers', true);
  perform set_config('request.headers', json_build_object('x-shelter-id', p_shelter::text)::text, true);
  update public.shelters
     set app_languages = private.clean_languages(p_app),
         website_languages = private.clean_languages(p_website),
         languages = private.clean_languages(p_website || p_app)
   where id = p_shelter;
  perform set_config('request.headers', coalesce(v_hdr, ''), true);
end;
$$;
revoke all on function public.product_admin_set_shelter_languages(uuid, text[], text[]) from public, anon;
grant execute on function public.product_admin_set_shelter_languages(uuid, text[], text[]) to authenticated, service_role;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.set_shelter_languages(text[]) owner to rls_definer;
    alter function public.get_shelter_languages() owner to rls_definer;
    alter function public.product_admin_shelter_languages() owner to rls_definer;
    alter function public.product_admin_set_shelter_languages(uuid, text[], text[]) owner to rls_definer;
  end if;
end $$;
notify pgrst, 'reload schema';
