# 2026-12-24: enclosures.description joins the Translations page (#encdt t1)

`enclosures.description` (0606) is prose, so it follows `map_rooms.description` (0175 section 5), not the `labels` path used by short names.
Migration 0626 registers it in `translatable_fields` (tier `reviewed`, the only tiers 0057 allows besides `machine`), attaches the shared
`queue_translations()` / `drop_translations()` triggers to `enclosures`, and queues a pending row for every description 0606 had already copied out of names.
The approved Thai lives in `translations`, like every other prose field. Rows leave the default "not yet approved" list once approved and show under "All, including approved".

Proved on dev with a login holding only the `translations` card: two enclosure descriptions saved and approved, and the database holds both as `approved` with the Thai text.
Not done here: showing the approved Thai on the enclosure screens themselves (that is the reader's work, #encsn t4).
