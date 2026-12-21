-- consumer: src/lib/photos/drive-access.ts, src/lib/photos/serve-photo.ts, src/app/api/videos/[fileId]/route.ts
-- #phorg t5: opening a picture asked the database twice, one call after the other (is_public_drive_file, then can_see_drive_file),
-- two round trips per picture. drive_file_access() asks the same two functions in the same order in ONE call, so the answer cannot differ:
--   'public'   is_public_drive_file says yes (the caller's own rights, as before)
--   'internal' not public, and can_see_drive_file says yes for this caller
--   'none'     neither. An error in either function is an error here, which the callers treat as "no", exactly as before.
-- Security invoker: nothing here widens anything. It is plpgsql, not sql, on purpose: a sql function has every function it calls permission-checked as it starts, so an anonymous caller (no grant on can_see_drive_file) would be refused even for a public file. Here a public file never asks can_see_drive_file (an anonymous caller holds no
-- grant on it, and still gets 'public' for a public file and an error for the rest, as before). Re-runnable. No card, no role named.
create or replace function drive_file_access(p_drive_file_id text)
returns text
language plpgsql
stable
security invoker
set search_path = public
as $$
begin
  if is_public_drive_file(p_drive_file_id) then return 'public'; end if;
  -- A caller with no right to ask (signed out) is told 'none' rather than given an error: the same "no" the routes always reached.
  if not has_function_privilege('can_see_drive_file(text)', 'execute') then return 'none'; end if;
  if can_see_drive_file(p_drive_file_id) then return 'internal'; end if;
  return 'none';
end;
$$;
revoke all on function drive_file_access(text) from public, anon;
grant execute on function drive_file_access(text) to anon, authenticated, service_role;
notify pgrst, 'reload schema';
