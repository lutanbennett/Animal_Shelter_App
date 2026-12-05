-- consumer: src/lib/adoption-updates/options.ts (ADOPTION_UPDATE_CHANNELS), src/app/website-updates/actions.ts (the attach action writes it)
--
-- #adupd, with 0482 in the same PR. One more allowed value for adoption_updates.channel: 'website', the anonymous form
-- on the public adoption page.
--
-- WHY IT IS NOT 'app'. 'app' means the signed-in adopter portal at /adopter-update (0360). Both paths are live at once
-- by Lutan's ruling on #updct the same day -- the new one is unproven until people use it, so the old one stays for now
-- and "goes later". Deciding when "later" has arrived means being able to ask which path the news actually came
-- through, and that question cannot be asked at all if both write the same code. One character of schema now, or a
-- migration plus a back-fill nobody can do later, because the information was never recorded.
--
-- Additive and re-runnable: the CHECK is dropped and recreated with one extra value, which no existing row can fail.
-- A CHECK rather than an enum is 0097's own choice, exactly so this is one line.
-- TO UNDO: recreate 0360's constraint, after moving any 'website' row to another code.

alter table adoption_updates drop constraint if exists adoption_updates_channel;
alter table adoption_updates add constraint adoption_updates_channel
  check (channel in ('line', 'facebook', 'email', 'visit', 'app', 'website'));

comment on column adoption_updates.channel is
  'How it came in: line, facebook, email, visit, app (the signed-in adopter portal) or website (the anonymous form on the public adoption page, vetted through adoption_update_submissions). Codes, labelled by the dictionaries; a CHECK rather than an enum so a new channel is one migration file (0097, 0360, 0483).';
