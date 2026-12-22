-- consumer: none (ownership only; every SQL day helper that calls shelter_time_zone() is unchanged)
-- 0597 made shelter_time_zone() SECURITY DEFINER but left it owned by postgres, the one flag on the strict tenancy lint
--   (rule 2, owner=postgres). Re-own it to rls_definer, which holds definer_all on shelters (0382), so it still reads shelters.time_zone
--   and the lint reads 0 flagged. Body, grants and search_path are untouched. Re-runnable.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.shelter_time_zone() owner to rls_definer;
  end if;
end $$;
