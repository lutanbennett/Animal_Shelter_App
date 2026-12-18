-- consumer: none
-- #bphfl t14. 0574's two definer functions run as rls_definer like every other bills function (0529): the tenancy check refuses a definer function
-- that Postgres owns, because that role skips every tenant policy. Re-runnable.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.mark_bill_card_slip(uuid, boolean, text) owner to rls_definer;
    alter function public.attach_slip_to_bill(uuid, uuid) owner to rls_definer;
  end if;
end $$;
