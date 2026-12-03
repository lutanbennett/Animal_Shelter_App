-- consumer: none (the sign-in page and every header read shelters.display_name / short_name already, 0400).
--
-- #trlbr. A new trial shelter arrives named like a sample shelter ("Sample Shelter 4" / "Sample 4"), not "Trial 4" and never blank.
-- Lutan, 2026-12-02: the trial "should be branded with sample information". The app side (namesFromRow) no longer falls back to a
-- customer's name for a blank row; this makes the trial maker set a real one.
--   1. trial_make_sandpit() (0453) also sets display_name / short_name in its one existing update on the new shelter.
--   2. Existing trial shelters with a BLANK name get the same pattern from their key number. A typed name is never overwritten,
--      and a shelter that is not a trial is never touched.
-- Additive and re-runnable. TO UNDO: restore the 0453 body of trial_make_sandpit(); the names already written stay (they are data).

create or replace function public.trial_make_sandpit()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare v_n int; v_id uuid; v_hdr text;
begin
  if not public.is_product_admin() then raise exception 'product admin only' using errcode = '42501'; end if;
  if (select auth.jwt() ->> 'aal') is distinct from 'aal2' then raise exception 'second step (aal2) required' using errcode = '42501'; end if;
  select coalesce(max((substring(key from '^trial-([0-9]+)$'))::int), 0) + 1 into v_n from public.shelters where key ~ '^trial-[0-9]+$';
  v_id := public.product_admin_create_shelter('trial-' || v_n, 'Sample Shelter ' || v_n);
  perform public.product_admin_create_shelter_admin_role(v_id);
  perform public.seed_shelter_defaults(v_id);
  v_hdr := current_setting('request.headers', true);
  perform set_config('request.headers', json_build_object('x-shelter-id', v_id::text)::text, true);
  update public.shelters
     set is_trial = true, trial_started_at = null, trial_ends_at = null,
         display_name = 'Sample Shelter ' || v_n, short_name = 'Sample ' || v_n
   where id = v_id;
  perform set_config('request.headers', coalesce(v_hdr, ''), true);
  return v_id;
end;
$$;
revoke all on function public.trial_make_sandpit() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.trial_make_sandpit() owner to rls_definer;
  end if;
end $$;

-- Existing trials with a blank name (a migration runs as a trusted caller, so no shelter header is needed).
update public.shelters
   set display_name = case when btrim(coalesce(display_name, '')) = '' then 'Sample Shelter ' || substring(key from '^trial-([0-9]+)$') else display_name end,
       short_name   = case when btrim(coalesce(short_name, ''))   = '' then 'Sample ' || substring(key from '^trial-([0-9]+)$') else short_name end
 where is_trial and key ~ '^trial-[0-9]+$'
   and (btrim(coalesce(display_name, '')) = '' or btrim(coalesce(short_name, '')) = '');
