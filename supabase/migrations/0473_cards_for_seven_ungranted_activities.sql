-- consumer: src/lib/permissions/cards.ts, src/lib/permissions/catalogue.ts
--
-- #rlcrd (Lutan, 2026-12-03: "Create the cards"): seven activities that no card granted, so only Admin could do them, each get a card of
-- its own. Their earlier Admin-only rulings (docs/ungranted-activities-allowlist.json, 2026-11-06 to 2026-11-12) are superseded by this
-- instruction; the records are deleted in the same change, as that file requires. No activity is added: all seven are already in
-- permission_activities. Equal to src/lib/permissions/cards.ts cell for cell (scripts/check-card-grants.mjs fails when they differ).
--
--   withdraw_death           placement.death_withdraw                    (includes view_residents, in card_includes)
--   publish_resident_photos  photos.resident_publish, photos.shelter_add, resident.who_and_where (read)
--   add_project_photos       projects.photos, projects.folders (read)
--   publish_projects         projects.publish, projects.folders (read)
--   correct_stock            stock.correct, stock.diets (edit), stock.medications (edit): record_stock_correction() asks stock.correct AND
--                            the list's own edit (0178, prerequisites.ts), so the card carries the lists' edit or it would do nothing
--   edit_reference_types     reference.types (edit)
--   show_medical_photos      appeal.medical_photo, appeal.run (the page the choice is made on)
--
-- NOBODY IS GIVEN ANY OF THEM; Lutan assigns cards. Admin needs nothing (outside the card system).
-- Additive and re-runnable.
-- TO UNDO: delete the card_features and card_grants rows for the seven cards (any role_cards rows for them first).

-- withdraw_death includes view_residents (the residents list it is reached from); the database stores that in card_includes, as 0302 did.
-- card_grants and card_includes are audited and carry no shelter_id, and record_audit() (0402) then takes the request header's shelter, which a
-- migration has none of. So the first shelter is named for this file's transaction (transaction-local, gone at commit); the audit rows are
-- the only effect. withdraw_death includes view_residents, which the database stores in card_includes (as 0302 did).
select set_config('request.headers', json_build_object('x-shelter-id', (select id::text from public.shelters order by created_at limit 1))::text, true);

insert into card_includes (card, included_card)
values ('withdraw_death', 'view_residents')
on conflict do nothing;

insert into card_grants (card, activity, level) values
  ('withdraw_death',          'placement.death_withdraw', 2),
  ('publish_resident_photos', 'photos.shelter_add',       2),
  ('publish_resident_photos', 'photos.resident_publish',  2),
  ('publish_resident_photos', 'resident.who_and_where',   1),
  ('add_project_photos',      'projects.folders',         1),
  ('add_project_photos',      'projects.photos',          2),
  ('publish_projects',        'projects.folders',         1),
  ('publish_projects',        'projects.publish',         2),
  ('correct_stock',           'stock.correct',            2),
  ('correct_stock',           'stock.diets',              2),
  ('correct_stock',           'stock.medications',        2),
  ('edit_reference_types',    'reference.types',          2),
  ('show_medical_photos',     'appeal.run',               2),
  ('show_medical_photos',     'appeal.medical_photo',     2)
on conflict (card, activity) do update set level = excluded.level;

-- The feature each card is filed under, as 0456 does.
insert into card_features (card, feature_id)
select c.card, coalesce(
  (select cf.feature_id from card_features cf where cf.card = 'who_does_what'),
  (select f.id from features f where f.key = 'staff_tasks_assistant'))
from (values ('withdraw_death'), ('publish_resident_photos'), ('add_project_photos'), ('publish_projects'),
             ('correct_stock'), ('edit_reference_types'), ('show_medical_photos')) as c(card)
where coalesce(
  (select cf.feature_id from card_features cf where cf.card = 'who_does_what'),
  (select f.id from features f where f.key = 'staff_tasks_assistant')) is not null
on conflict (card) do nothing;
