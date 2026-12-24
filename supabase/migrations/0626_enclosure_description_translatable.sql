-- consumer: src/app/management/translations/, src/lib/translations/labels.ts
-- #encdt t1: enclosures.description (0606) is prose, so it joins the Translations page like map_rooms.description (0175): it is
-- registered in translatable_fields, and the shared queue_translations()/drop_translations() triggers (0499) open a row per target language.
-- The shape is copied from 0175 section 5, not invented. Tier 'reviewed' = a person approves it (0057's constraint).
-- Back-fill: descriptions 0606 already copied out of names get their pending rows now; a later edit goes through the trigger.
-- Re-runnable: on conflict do nothing / drop trigger if exists. Undo, in a new file: delete the registry row and drop both triggers.

insert into translatable_fields (table_name, column_name, tier) values
  ('enclosures', 'description', 'reviewed')
on conflict do nothing;

drop trigger if exists enclosures_queue_translations on enclosures;
create trigger enclosures_queue_translations
  after insert or update on enclosures
  for each row execute function queue_translations();
drop trigger if exists enclosures_drop_translations on enclosures;
create trigger enclosures_drop_translations
  after delete on enclosures
  for each row execute function drop_translations();

-- Back-fill: a no-op update fires nothing (new = old), so queue the rows directly, as queue_translations() would.
insert into translations (table_name, row_id, column_name, source_lang, target_lang, source_text, status, shelter_id)
select 'enclosures', e.id, 'description', private.source_language(btrim(e.description), e.shelter_id), tgt,
       btrim(e.description), 'pending', e.shelter_id
  from enclosures e
  cross join lateral unnest(private.translation_targets(private.source_language(btrim(e.description), e.shelter_id), e.shelter_id)) as tgt
 where nullif(btrim(e.description), '') is not null
on conflict (table_name, row_id, column_name, target_lang) do nothing;

notify pgrst, 'reload schema';
