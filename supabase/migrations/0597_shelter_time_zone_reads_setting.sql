-- consumer: none (every SQL day helper and trigger that calls shelter_time_zone() / shelter_today() / shelter_date() reads it; the app reads the zone in #regst t8)
-- #regst t7 (time zone step 3): shelter_time_zone() now reads shelters.time_zone (0589) for the caller's own shelter.
--   WHEN THE FALLBACK APPLIES: only when there is no shelter to read: current_shelter_id() is null (a script or trusted caller with no
--   shelter header) or the shelter row is missing. Then, and only then, it returns 'Asia/Bangkok'. A shelter with a zone always gets its own.
--   For every existing shelter (all backfilled Asia/Bangkok by 0589) the answer is unchanged.
-- STABLE, not IMMUTABLE: the answer depends on the caller's shelter. Checked: no index expression, generated column or immutable
--   function calls shelter_time_zone() (the only zone-related index, bills_shelter_date_idx, is on plain columns); shelter_today() and
--   shelter_date() were already STABLE (0073) and keep working as column defaults.
-- SECURITY DEFINER with search_path = public so a signed-out visitor (anon, per-shelter header) can still ask for their shelter's zone
--   without being granted any read on shelters. It returns one zone name, never a row. Grants are unchanged (create or replace keeps them).
-- The console zone stays read-only (decision 2026-12-21-time-zone-step-3.md). Re-runnable. Undo: new file restoring 0073's constant.
create or replace function public.shelter_time_zone()
returns text
language sql
stable
parallel safe
security definer
set search_path = public
as $$
  select coalesce(
    (select s.time_zone from public.shelters s where s.id = public.current_shelter_id()),
    'Asia/Bangkok')
$$;

comment on function public.shelter_time_zone() is
  'The caller''s shelter''s IANA time zone (shelters.time_zone). Falls back to Asia/Bangkok only when there is no shelter (no shelter header, a script, a trusted caller).';
