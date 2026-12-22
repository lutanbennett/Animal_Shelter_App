# Enclosure description column (#encsn t3, schema half)

Migration `0606_enclosure_description.sql`. Adds `enclosures.description` and copies the bracketed / dash part of a name into it.

- **`name` is not changed.** 0058's header says enclosure names are Drive folder path components and that the Lifecycle pseudo-enclosures are matched by name. Renaming would move folders, so the migration copies and leaves the name alone. Shortening the name is a separate, deliberate step (t4 or later) that must handle the folders.
- **No `description_th` column.** 0600 dropped every `_th` column; a Thai twin is now `labels -> 'description' ->> 'th'` on the row's existing `labels` jsonb (0506). Nothing to add, and no new `_th` for `check-translations-unlisted` to ask about. Registering it for the Translations page goes with t4, which is the code that reads it.
- **Dev has 8 matching names, not 9** (E19, E30, E42, E45, E48, E51, E60, E9 on dev; the brief's codes come from another database). The migration is pattern-based (`X (Y)`, `X - Y`), so production gets whatever matches there. Other 84 dev rows stay null.
- **Same-zone duplicate check from t3's detail** (two enclosures with one short name in one zone) is not answered by this migration; it matters when the name is shortened, not now, since names are unchanged.
