-- consumer: none (ownership only; the view's body, columns and grants are unchanged)
--
-- #vwown (docs/decisions/2026-12-08-dev-view-owner.md). public.public_site_content was owned by postgres on dev, which has
-- BYPASSRLS, instead of rls_definer (0375). `create or replace view` keeps whatever owner the view already has, so a view that
-- was ever recreated keeps the executing role for ever; ownership is not in schema_migrations, so no drift check sees it.
-- A no-op on a database where the owner is already rls_definer (production, measured 2026-12-08). Re-runnable.
-- TO UNDO: alter view public.public_site_content owner to postgres.

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter view public.public_site_content owner to rls_definer;
  end if;
end $$;
