-- consumer: src/lib/permissions/catalogue.ts, src/lib/permissions/cards.ts
--
-- The schema half of the playing-card print sheet (#tapcd).
-- 1. The activity facility.signage_print, Read/None: producing the files for the signs that go on the fences.
-- 2. The card print_signage ("QR codes and playing cards", Lutan 2026-12-07): that activity, plus the enclosure read the QR codes need
--    and the resident record read a playing card's face needs. It takes nothing from the enclosures card or view_residents.
-- Nothing is given to any role and Admin gets nothing: who holds the card is an assignment in Who does what. Re-runnable.

-- card_grants and permission_activities are the shared catalogue and record_audit() stamps from the request's shelter header (0402);
-- a migration has no header, so stamp the audit rows with the first shelter for this transaction only (as 0456 does).
select set_config('request.headers', json_build_object('x-shelter-id', (select id::text from shelters order by created_at, id limit 1))::text, true);

insert into permission_activities (key, kind, area, sort)
values ('facility.signage_print', 'readonly', 'enclosures', 98)
on conflict (key) do update set kind = excluded.kind, area = excluded.area, sort = excluded.sort;

insert into card_grants (card, activity, level) values
  ('print_signage', 'facility.signage_print', 1),
  ('print_signage', 'facility.enclosures', 1),
  ('print_signage', 'resident.record', 1)
on conflict (card, activity) do update set level = excluded.level;

insert into card_features (card, feature_id)
select 'print_signage', f.id from features f where f.key = 'housing_and_moves'
on conflict (card) do update set feature_id = excluded.feature_id;

select set_config('request.headers', '', true);
