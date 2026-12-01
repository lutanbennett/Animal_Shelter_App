-- consumer: src/app/platform/actions.ts
--
-- #sg4lz: clear a CLOSED shelter's stored Google connection (Drive and Calendar). Gap found by #1954 and written into
-- docs/shelter-offboarding.md step 8. Decision: docs/decisions/2026-12-01-clear-closed-shelter-google.md.
--
-- WHY A PRODUCT-ADMINISTRATOR FUNCTION AND NOT A CARD: shelter_drive_credentials (0404) and shelter_calendar_credentials revoke
-- everything from anon and authenticated, so no login of any card could ever write them. Product administrator sits outside the card
-- system by Lutan's decision of 2026-11-18; this follows that existing exception and adds none. Gate copied from 0453:62-66.
--
-- WHAT IT DOES: deletes the shelter's row in each table (our client id, encrypted secret, encrypted refresh token, status). Deleting
-- rather than nulling, because the reader (src/lib/google/shelter-drive-decide.ts) reads "no row" for any shelter but the fallback one
-- as "not connected" and refuses, whereas a row with nulled secrets reads as a broken connection and feeds the dead-token alerts.
-- WHAT IT DOES NOT DO: touch the shelter's own Google account, Drive folder, files or calendar, or shelters.drive_root_folder_id.
-- Their files stay theirs; we only drop our ability to write to them (#sndpt's precedent, 0453/0454).
--
-- Refuses a shelter that is still open (archived_at is null): that guard is what stops it breaking a working customer.
-- Returns how many stored connections were removed (0, 1 or 2), so the console can say "there was nothing stored".
-- Re-runnable. TO UNDO: drop function public.product_admin_clear_shelter_google(uuid);

create or replace function public.product_admin_clear_shelter_google(p_shelter uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare v_hdr text; v_drive integer; v_cal integer;
begin
  if not public.is_product_admin() then raise exception 'product admin only' using errcode = '42501'; end if;
  if (select auth.jwt() ->> 'aal') is distinct from 'aal2' then raise exception 'second step (aal2) required' using errcode = '42501'; end if;
  if not exists (select 1 from public.shelters where id = p_shelter) then raise exception 'no such shelter' using errcode = '22023'; end if;
  if (select archived_at from public.shelters where id = p_shelter) is null then raise exception 'this shelter is still open; close it first' using errcode = '22023'; end if;

  v_hdr := current_setting('request.headers', true);
  perform set_config('request.headers', json_build_object('x-shelter-id', p_shelter::text)::text, true);
  delete from public.shelter_drive_credentials where shelter_id = p_shelter;
  get diagnostics v_drive = row_count;
  delete from public.shelter_calendar_credentials where shelter_id = p_shelter;
  get diagnostics v_cal = row_count;
  perform set_config('request.headers', coalesce(v_hdr, ''), true);
  return v_drive + v_cal;
end;
$$;

revoke all on function public.product_admin_clear_shelter_google(uuid) from public, anon;
grant execute on function public.product_admin_clear_shelter_google(uuid) to authenticated, service_role;
