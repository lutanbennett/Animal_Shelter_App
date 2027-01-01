-- consumer: none
-- #dclck t4. Photos and videos of a deceased animal may be added, approved, moved and removed again.
--
-- 0052 (2026-09-21) opened them after death. 0577 (2026-12-19) restated enforce_deceased_lock_attachment() to let a late blood-test file in,
-- started from 0026's body and so silently dropped that opening. This is 0577's body with 0052's photo exemption put back.
-- Nothing else changes: every other owner's file stays locked (a late blood-test file may still be added), and the residents,
-- visit, procedure and other record locks are separate functions and untouched. Who may do it is still decided by the cards (RLS and the
-- approval stamp); this trigger only stops refusing it for the dead.
-- Additive and re-runnable. Undo: restore the function body from 0577.

create or replace function enforce_deceased_lock_attachment()
returns trigger
language plpgsql
as $$
declare
  v_new_id uuid;
  v_old_id uuid;
begin
  if deceased_lock_bypassed() then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;

  -- #nodoc t40: a late lab report. Adding a file to a blood test is always allowed; changing or removing one is not.
  if tg_op = 'INSERT' and new.owner_type = 'blood_test' then
    return new;
  end if;

  -- #dclck t4 (restores 0052): a resident's own photos and videos stay open after death. An UPDATE that re-homes a file from
  -- another owner type is not a photo change and falls through to the check below.
  if tg_op = 'DELETE' then
    if old.owner_type = 'resident' then return old; end if;
  elsif new.owner_type = 'resident' then
    if tg_op = 'INSERT' then return new; end if;
    if old.owner_type = 'resident' then return new; end if;
  end if;

  if tg_op <> 'DELETE' then
    v_new_id := attachment_resident_id(new.owner_type, new.owner_id);
  end if;
  if tg_op <> 'INSERT' then
    v_old_id := attachment_resident_id(old.owner_type, old.owner_id);
  end if;

  if (v_new_id is not null and resident_is_deceased(v_new_id))
    or (v_old_id is not null and resident_is_deceased(v_old_id))
  then
    raise exception 'This resident is deceased — their record is read-only.'
      using errcode = 'restrict_violation';
  end if;

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

notify pgrst, 'reload schema';
