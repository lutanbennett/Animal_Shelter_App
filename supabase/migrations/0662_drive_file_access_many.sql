-- consumer: src/lib/photos/drive-access.ts, src/lib/photos/access-batch.ts
-- #phorg t7: a page asks once for all its pictures instead of once for each (Lutan's yes, 2026-12-29).
-- public_drive_files() and can_see_drive_files() answer for a list of file ids; drive_file_access_many() puts the two together as
-- drive_file_access() (0592) does for one. is_public_drive_file() (0441) and can_see_drive_file() (0498) now ask them for a list of one,
-- so the tables that decide are named in ONE place: a later migration adding a table edits the list function and both kinds of ask follow.
-- The branches are 0441's and 0498's with "= id" turned into "= any(ids)". Security invoker throughout: the same rows and policies
-- decide, for the same caller. No card added, no role named. Re-runnable.

create or replace function public_drive_files(p_drive_file_ids text[])
returns setof text
language sql
stable
security invoker
set search_path = public
as $$
    select hero_drive_file_id from public_site_content where hero_drive_file_id = any(p_drive_file_ids)
    union all
    select donate_photo_drive_file_id from public_site_content where donate_photo_drive_file_id = any(p_drive_file_ids)
    union all
    select foster_photo_drive_file_id from public_site_content where foster_photo_drive_file_id = any(p_drive_file_ids)
    union all
    select volunteer_photo_drive_file_id from public_site_content where volunteer_photo_drive_file_id = any(p_drive_file_ids)
    union all
    select about_photo_drive_file_id from public_site_content where about_photo_drive_file_id = any(p_drive_file_ids)
    union all
    select logo_drive_file_id from public_site_content where logo_drive_file_id = any(p_drive_file_ids)
    union all
    select drive_file_id from public_site_content_photos where drive_file_id = any(p_drive_file_ids)
    union all
    select logo_drive_file_id from public_shelter_friends where logo_drive_file_id = any(p_drive_file_ids)
    union all
    select drive_file_id from public_resident_photos where drive_file_id = any(p_drive_file_ids)
    union all
    select drive_file_id from public_project_photos where drive_file_id = any(p_drive_file_ids)
    union all
    select cover_drive_file_id from public_projects where cover_drive_file_id = any(p_drive_file_ids)
    union all
    select profile_photo_drive_file_id from public_resident_profiles where profile_photo_drive_file_id = any(p_drive_file_ids)
    union all
    select profile_photo_drive_file_id from public_recent_adoptions where profile_photo_drive_file_id = any(p_drive_file_ids)
    union all
    select profile_photo_drive_file_id from public_resident_cards where profile_photo_drive_file_id = any(p_drive_file_ids)
    union all
    select qr_drive_file_id from public_donation_channels where qr_drive_file_id = any(p_drive_file_ids)
    union all
    select drive_file_id from public_appeal_photos where drive_file_id = any(p_drive_file_ids)
    union all
    select drive_file_id from public_adoption_updates where drive_file_id = any(p_drive_file_ids)
    union all
    select photo_drive_file_id from public_shop_links where photo_drive_file_id = any(p_drive_file_ids)
    union all
    select drive_file_id from public_fundraising_event_photos where drive_file_id = any(p_drive_file_ids)
    union all
    select photo_drive_file_id from public_merch_products where photo_drive_file_id = any(p_drive_file_ids)
    union all
    select drive_file_id from public_platform_content where drive_file_id = any(p_drive_file_ids);
$$;

revoke all on function public_drive_files(text[]) from public, anon;
grant execute on function public_drive_files(text[]) to anon, authenticated, service_role;

create or replace function can_see_drive_files(p_drive_file_ids text[])
returns setof text
language sql
stable
security invoker
set search_path = public
as $$
    select drive_file_id from attachments where drive_file_id = any(p_drive_file_ids)
    union all
    select drive_file_id from project_photos where drive_file_id = any(p_drive_file_ids)
    union all
    select drive_file_id from maintenance_photos where drive_file_id = any(p_drive_file_ids)
    union all
    select drive_file_id from community_outing_photos where drive_file_id = any(p_drive_file_ids)
    union all
    select logo_drive_file_id from shelter_friends where logo_drive_file_id = any(p_drive_file_ids)
    union all
    select label_drive_file_id from medication where label_drive_file_id = any(p_drive_file_ids)
    union all
    select label_drive_file_id from stock_medications where label_drive_file_id = any(p_drive_file_ids)
    union all
    select drive_file_id from pending_photos where drive_file_id = any(p_drive_file_ids)
    union all
    select drive_file_id from memes where drive_file_id = any(p_drive_file_ids)
    union all
    select drive_file_id from reels where drive_file_id = any(p_drive_file_ids)
    union all
    select drive_file_id from donation_receipts where drive_file_id = any(p_drive_file_ids)
    union all
    select deceased_summary_drive_file_id from residents where deceased_summary_drive_file_id = any(p_drive_file_ids)
    union all
    select deceased_index_drive_file_id from residents where deceased_index_drive_file_id = any(p_drive_file_ids)
    union all
    select drive_file_id from foundation_documents where drive_file_id = any(p_drive_file_ids)
    union all
    select photo_drive_file_id from merch_products where photo_drive_file_id = any(p_drive_file_ids) and (select has_permission('merch.manage', 'edit'))
    union all
    select drive_file_id from adoption_update_submission_files where drive_file_id = any(p_drive_file_ids);
$$;

revoke all on function can_see_drive_files(text[]) from public, anon;
grant execute on function can_see_drive_files(text[]) to authenticated, service_role;

create or replace function is_public_drive_file(p_drive_file_id text)
returns boolean
language sql
stable
security invoker
set search_path = public
as $$
  select exists (select 1 from public_drive_files(array[p_drive_file_id]));
$$;

create or replace function can_see_drive_file(p_drive_file_id text)
returns boolean
language sql
stable
security invoker
set search_path = public
as $$
  select exists (select 1 from can_see_drive_files(array[p_drive_file_id]));
$$;

-- One row per id asked, in no particular order. plpgsql for 0592's reason: a signed-out caller has no grant on can_see_drive_files.
create or replace function drive_file_access_many(p_drive_file_ids text[])
returns table (file_id text, access text)
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  v_public text[];
  v_internal text[] := '{}';
begin
  if cardinality(p_drive_file_ids) > 200 then raise exception 'too many files at once' using errcode = '22023'; end if;
  v_public := array(select public_drive_files(p_drive_file_ids));
  if has_function_privilege('can_see_drive_files(text[])', 'execute') then
    -- Only what is not public is asked about, as for one file.
    v_internal := array(select can_see_drive_files(array(select unnest(p_drive_file_ids) except select unnest(v_public))));
  end if;
  return query
    select i, case when i = any(v_public) then 'public' when i = any(v_internal) then 'internal' else 'none' end
      from unnest(p_drive_file_ids) as i;
end;
$$;
revoke all on function drive_file_access_many(text[]) from public, anon;
grant execute on function drive_file_access_many(text[]) to anon, authenticated, service_role;

notify pgrst, 'reload schema';
