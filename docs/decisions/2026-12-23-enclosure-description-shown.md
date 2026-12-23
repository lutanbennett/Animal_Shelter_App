# Show the enclosure description, keep it off the tag, filter tags by zone (#encsn t4, t5)

No migration. Built on `0606` (#2666): `enclosures.description`, Thai in `labels->'description'->'th'`. `name` is unchanged.

## Where an enclosure name renders, and what each got (t4)

- **Given the description:** the Enclosures list cards (`src/app/enclosures/EnclosureGrid.tsx`, "Name - description", Thai description for a Thai reader when set); the admin Enclosures screen (`src/app/admin/enclosures`, shown under the name and the Thai name, and editable).
- **Deliberately left short:** the QR tag, its sheet, `tags.csv` and the typing list (the whole point of the split); the map and its room labels, the playing cards, breadcrumbs, resident location lines, pickers, maintenance and move menus (small or dense, a name is a pick-key there). Nothing was changed in them.
- **Edit gate:** the admin save asks `facility.enclosures` (edit), as it already did; the description fields are in that same action, so they are drawn only where the row's edit button is.

## Not done: registering `description` for the Translations page

That registry is `translatable_labels`, a table whose rows are inserted by a migration. This stream has no migration slot, so it was not written. The Thai description is still saved and read (labels jsonb); it just does not yet appear on the Translations page. **For the planner to file:** a small schema PR registering `('enclosures','description',...)`. Note the registry is keyed on a `_th` column name and 0600 dropped those, so check how `label_translations()` reads a `labels` key before writing it.

## Tag page zone filter (t5)

A plain GET form on `/enclosures/tags` (`?zone=<name>`, default all; an unknown name reads as all). The count line and both downloads follow the filter, and the saved file names carry the zone (`enclosure-tags-sheet-<zone>.svg`, `enclosure-tags-<zone>.zip`). Lifecycle stays excluded. No colour is printed (Lutan, 2026-12-20).
