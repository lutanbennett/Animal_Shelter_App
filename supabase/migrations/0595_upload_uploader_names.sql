-- consumer: src/app/uploads/waiting/page.tsx
--
-- Uploads not yet filed shows who uploaded each item (#rvhub t7). public.app_users opens only for the cards that work with logins
-- (private.works_with_logins(), 0263), so a login whose cards read an upload type but not app_users saw a dash for every name.
-- login_display_name() (0370) answers only for the two translations cards and must not be widened. This is a name-only form for this screen.
--
-- Asks the SAME activities as document_uploads_select (0551), so a login that may read any type of upload may read the names, and
-- nobody else: bills.record / bills.all, stock.delivery, medical.blood_tests, medical.visits (read), photos.resident_add,
-- photos.shelter_add. Returns id and a display name only, never the email address (the part before the @ stands in when no name is
-- set, as login_display_name does). Reads private.app_users, which already limits a login to its own shelter (0395), so another
-- shelter's people come back as nothing. Signed out: has_permission is false, so nothing; and anon has no execute.
create or replace function upload_uploader_names(p_ids uuid[])
returns table (id uuid, display_name text)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not (
    (select has_permission('bills.record')) or (select has_permission('bills.all'))
    or (select has_permission('stock.delivery')) or (select has_permission('medical.blood_tests'))
    or (select has_permission('medical.visits', 'read'))
    or (select has_permission('photos.resident_add')) or (select has_permission('photos.shelter_add'))
  ) then
    return;
  end if;
  return query
    select u.id, coalesce(nullif(u.display_name, ''), nullif(split_part(u.email, '@', 1), ''))::text
      from private.app_users u
     where u.id = any (p_ids);
end;
$$;

comment on function upload_uploader_names(uuid[]) is
  'Display names (never emails) of logins in the caller''s shelter, for a caller whose cards read any type of upload (0551 activities). 0595.';

revoke all on function upload_uploader_names(uuid[]) from public, anon;
grant execute on function upload_uploader_names(uuid[]) to authenticated, service_role;

notify pgrst, 'reload schema';
