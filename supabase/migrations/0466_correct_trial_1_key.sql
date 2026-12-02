-- consumer: none. A one-off data correction, not a schema change.
--
-- #sndbt. Setting the first trial sandpit up by hand on production, the key was typed `trail-1` instead of
-- `trial-1` (and the address with dots instead of a hyphen). Lutan asked for it corrected rather than redone:
-- the shelter already has its Admin role, its login, its receipt numbers and its starting content.
--
-- WHY THE KEY MUST BE CORRECTED RATHER THAN LIVED WITH. Nothing reads `trail-1`, and two things look for
-- `trial-<n>` exactly:
--   * scripts/trial-sample.mjs --shelter trial-1 would not find it, so the sandpit could never be seeded;
--   * trial_make_sandpit() (0453) numbers the pool from `^trial-[0-9]+$`, so it would hand out `trial-1`
--     again for the next sandpit and collide with this one's intended name.
--
-- WHY IT IS SAFE. shelters.key carries no trigger and no constraint but uniqueness and its format check.
-- Nothing copies it into storage, an address or a Drive folder name: addresses are their own rows keyed by
-- shelter_id, and the only code that reads a key by value compares it to FALLBACK_SHELTER_KEY ("lanna"),
-- which this does not touch. The create form's "It cannot be changed afterwards" is copy, not a rule (#shfbk).
--
-- EVERY STEP IS GUARDED so a second run, or a production that never had the typo, changes nothing and raises
-- nothing. Re-runnable. TO UNDO: set the key back; no other row references it by value.

do $$
declare v_id uuid; v_n bigint;
begin
  -- 1. The key.
  select id into v_id from public.shelters where key = 'trail-1';
  if v_id is null then
    raise notice '0466: no shelter keyed trail-1; nothing to correct.';
  elsif exists (select 1 from public.shelters where key = 'trial-1') then
    raise exception '0466: trial-1 already exists, so trail-1 cannot take that key; look before forcing it';
  else
    update public.shelters set key = 'trial-1' where id = v_id;
    raise notice '0466: key trail-1 -> trial-1 on %', v_id;
  end if;

  -- 2. The address, only the exact dotted form, and only if the correct one is not already there. Separate
  --    from step 1 on purpose: if the address was typed some other way, this is a no-op and says so rather
  --    than guessing at what was meant.
  if exists (select 1 from public.shelter_hosts where host = 'trial.1.cooperjaidee.org')
     and not exists (select 1 from public.shelter_hosts where host = 'trial-1.cooperjaidee.org') then
    update public.shelter_hosts set host = 'trial-1.cooperjaidee.org' where host = 'trial.1.cooperjaidee.org';
    get diagnostics v_n = row_count;
    raise notice '0466: host trial.1.cooperjaidee.org -> trial-1.cooperjaidee.org (% row)', v_n;
  else
    raise notice '0466: no dotted trial.1 address to correct (or the hyphened one already exists); left alone.';
  end if;

  -- 3. Prove it rather than assume it.
  if exists (select 1 from public.shelters where key = 'trail-1') then
    raise exception '0466: trail-1 survived the correction';
  end if;
  if exists (select 1 from public.shelter_hosts where host = 'trial.1.cooperjaidee.org') then
    raise exception '0466: the dotted address survived the correction';
  end if;
end $$;
