-- consumer: src/lib/photos/drive-access.ts, src/lib/photos/access-batch.ts
-- #phstd t3: make the photo access check short. Measured on dev (2027-01-02), one call of public_drive_files() for 100 files spent
-- about 55 ms PLANNING its 22-view union and about 10 ms running it, every call: a LANGUAGE SQL function with a SET clause is never
-- inlined and its plan is never kept, so each ask re-planned every public view (and can_see_drive_files() its 16 tables) from scratch.
-- The fix keeps every arm and every order exactly as 0674 (public_drive_files) and 0662 (can_see_drive_files) wrote them and only
-- moves each body into plpgsql, whose static query plan is kept for the connection; plan_cache_mode = force_generic_plan keeps one plan
-- for any list of ids instead of re-planning the first five. So the answer cannot change: the same views, tables, policies and caller
-- decide, and a public photo is still answered 'public' before anything else is asked (drive_file_access/_many are unchanged).
-- Why not "look up the photo's own record first" as the task worded it: a caller (signed out, or holding few cards) cannot see the
-- photo's own row, and 'public' must win over 'internal' for the cache header, so the public lists still have to be asked for every
-- signed-out file and every file a login sees; only a security definer lookup could skip them, and that is hard-coded security.
-- Harness: supabase/harness/0693_drive_access_plan_cache_harness.sql compares old and new answers for every file on dev.
-- Security invoker throughout; no card added, no role named. Re-runnable. TO UNDO: re-run the two definitions from 0674 and 0662.

create or replace function public_drive_files(p_drive_file_ids text[])
returns setof text
language plpgsql
stable
security invoker
set search_path = public
set plan_cache_mode = force_generic_plan
as $$
begin
  return query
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
  select drive_file_id from public_platform_content where drive_file_id = any(p_drive_file_ids)
    union all
  select drive_file_id from public_origin_media where drive_file_id = any(p_drive_file_ids);
end;
$$;
revoke all on function public_drive_files(text[]) from public, anon;
grant execute on function public_drive_files(text[]) to anon, authenticated, service_role;

create or replace function can_see_drive_files(p_drive_file_ids text[])
returns setof text
language plpgsql
stable
security invoker
set search_path = public
set plan_cache_mode = force_generic_plan
as $$
begin
  return query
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
end;
$$;
revoke all on function can_see_drive_files(text[]) from public, anon;
grant execute on function can_see_drive_files(text[]) to authenticated, service_role;

notify pgrst, 'reload schema';
