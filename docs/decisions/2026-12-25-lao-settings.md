# 2026-12-25: a shelter can list Lao, and typed Lao is detected (#mulng t13, first half)

- `detect_language()` (0056, never redefined until now) is three-way: Lao U+0E80-U+0EFF, Thai, Latin. Same rule as before (a script more than 3x each other script wins, else the first letter). `private.source_language()` (0499) files a Lao text as `lo` only when the shelter lists `lo`.
- The setting is a **Languages card on Website > Contact**, asked of `website.content` (no new card). A login cannot read or write `shelters`, so migration 0630 adds two card-checked definer functions: `set_shelter_languages(text[])` (always keeps `en`) and `get_shelter_languages()`. `shelters_languages_valid` (0490) already allowed `lo`.
- Thai can be unticked; English is shown ticked and fixed.
- Proven on dev by driving the page: tick Lao, save, reload, ticked; Translations mentions Lao; list put back.
- Found, not fixed: the brief said `detect_language` was redefined in 0499; it was not, only `source_language` was.
