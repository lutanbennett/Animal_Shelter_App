-- consumer: src/app/platform/actions.ts
--
-- #sg4lz, second file: hands product_admin_clear_shelter_google (0457) to rls_definer, as 0453:112-118 does for its siblings, so the
-- function does not run as postgres (which has BYPASSRLS on Supabase and would skip every tenant policy). rls_definer already holds
-- the definer_all policy on both credential tables (0404 and the calendar table's migration).
-- A SEPARATE FILE, NOT AN EDIT TO 0457: 0457 was already applied to dev when CI asked for this, and the runner never re-runs an applied
-- file, so an edit would have left dev owned by postgres for good while the file claimed otherwise.
-- Re-runnable. TO UNDO: alter function public.product_admin_clear_shelter_google(uuid) owner to postgres;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.product_admin_clear_shelter_google(uuid) owner to rls_definer;
  end if;
end $$;
