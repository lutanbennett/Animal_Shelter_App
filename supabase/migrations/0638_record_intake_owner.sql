-- consumer: none (ownership only; the function body and its callers are unchanged)
--
-- 0634 dropped record_intake() and created it again, so it came back owned by postgres, which row-level security does not
-- hold. Run as postgres it can see every shelter's enclosures: an intake with no enclosure took any shelter's "Unassigned",
-- and one naming another shelter's enclosure was accepted. This gives it back to rls_definer, as it was before 0634.
-- docs/decisions/2026-12-25-record-intake-owner.md. Re-runnable.

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.record_intake(
      text, date, text, text, text, text, text, numeric, text, text, text, text, boolean, boolean, uuid, text,
      uuid, text, numeric, resident_size, uuid, compatibility, compatibility, compatibility, energy_level,
      text, boolean, integer) owner to rls_definer;
  end if;
end $$;

notify pgrst, 'reload schema';
