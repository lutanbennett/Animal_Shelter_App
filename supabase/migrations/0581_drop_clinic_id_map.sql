-- consumer: none
-- #shrec t4: drops the one-off clinic-to-supplier pairing table 0564 read and created (#orgcl). It held a phone,
-- map link and address per old clinic and has finished its job; nothing reads it (checked on dev: pg_depend,
-- foreign keys, function bodies and views all empty). No cascade, so an unknown dependant fails loudly.
-- 0564 still creates it on a fresh replay and this drops it straight after, so a replay stays sound.
-- TO REBUILD (only if 0564's logic ever has to be re-run): create table public.clinic_id_map
--   (clinic_id uuid primary key, org_id uuid unique, phone text, map_url text, address text);
--   enable row level security; revoke all from public, anon, authenticated; grant all to service_role;
--   policy definer_all for all to rls_definer using (true) with check (true); then load the pairing file.
-- Re-runnable.

drop table if exists public.clinic_id_map;
