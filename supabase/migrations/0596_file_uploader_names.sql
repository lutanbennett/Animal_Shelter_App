-- consumer: src/app/management/files/page.tsx
--
-- Files (management/files) shows who uploaded each file (#rvhub t8). public.app_users opens only for the cards that work with logins
-- (private.works_with_logins(), 0263) and files.browse is not one of them, so a login holding only that card saw a dash for every name.
-- login_display_name() (0370) and upload_uploader_names() (0595) answer for other screens' activities and must not be widened.
--
-- Asks the SAME activity the Files list itself asks (file_index select, 0568/0584): files.browse at read. Returns id and a display
-- name only, never the email address (the part before the @ stands in when no name is set). Reads private.app_users, which already
-- limits a login to its own shelter (0395). Signed out: has_permission is false, so nothing; and anon has no execute.
create or replace function file_uploader_names(p_ids uuid[])
returns table (id uuid, display_name text)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not (select has_permission('files.browse', 'read')) then
    return;
  end if;
  return query
    select u.id, coalesce(nullif(u.display_name, ''), nullif(split_part(u.email, '@', 1), ''))::text
      from private.app_users u
     where u.id = any (p_ids);
end;
$$;

comment on function file_uploader_names(uuid[]) is
  'Display names (never emails) of logins in the caller''s shelter, for a caller holding files.browse (read). 0596.';

revoke all on function file_uploader_names(uuid[]) from public, anon;
grant execute on function file_uploader_names(uuid[]) to authenticated, service_role;

notify pgrst, 'reload schema';
