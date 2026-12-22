-- consumer: none
-- #encsn t3 (schema half): an enclosure gets a `description`, the words after its short name ("Hallway Small Dogs Only"), so the tag can
-- carry the short name alone while screens with room show both. Nothing reads it yet (t4 does).
--
-- THE THAI TWIN IS NOT A `description_th` COLUMN. 0600 dropped every `_th` column: a translation now lives in the row's `labels` jsonb,
-- {"description": {"th": "..."}}, and `enclosures.labels` already exists (0506). So there is nothing to add for Thai, and no new `_th`
-- column for check-translations-unlisted to ask about. Registering the field for the Translations page belongs with the code that reads it (t4).
--
-- THE NAME IS NOT CHANGED. 0058's header: enclosure names are Drive folder path components (Enclosure Maintenance/<Zone>/<Enclosure>/) and
-- the Lifecycle pseudo-enclosures are matched by name. Renaming would move folders, so this file only COPIES the bracketed / dash part into
-- `description` and leaves `name` exactly as it was. Shortening the name is a later, deliberate step. See docs/decisions/2026-12-22-enclosure-description.md.
--
-- Backfill: "X (Y)" and "X - Y" give Y; every other row stays null. Only fills a null, so re-running never overwrites an edit.
-- Additive and re-runnable. Undo, in a new file: alter table enclosures drop column description.

alter table enclosures add column if not exists description text;

update enclosures
   set description = trim(m[1])
  from (select id, regexp_match(name, '^.+? \((.+)\)\s*$') as m from enclosures) s
 where enclosures.id = s.id and s.m is not null and enclosures.description is null and trim(s.m[1]) <> '';

update enclosures
   set description = trim(m[1])
  from (select id, regexp_match(name, '^.+? - (.+)$') as m from enclosures) s
 where enclosures.id = s.id and s.m is not null and enclosures.description is null and trim(s.m[1]) <> ''
   and enclosures.name !~ '\(';

notify pgrst, 'reload schema';
