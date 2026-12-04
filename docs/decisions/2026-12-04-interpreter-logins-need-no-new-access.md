# Interpreter logins need no new access (#intpl, shelter half)

Lutan, 2026-12-04: *"I would prefer a login specifically for interpreters ... in the future if we go more international I will need to hire interpreters for different languages."*

## Decision

The shelter half needs no code, no new card and no new exception. An interpreter is a role holding exactly one translation card, built in Settings → Who does what:

- `view_translations`: read the queue and drafts, change nothing (0298).
- `propose_translations`: propose wording, cannot approve its own (0296).
- `translations`: view, manage and propose (approve).
- `approve_product_translations` (0477) is a fourth: the product site's own words only. The item did not mention it.

Manual topic `translations-interpreter-login` explains the setup.

## What was proved (driven, `dev-signin.mjs --cards view_translations`, 2026-12-04)

- `/management/translations` opens and `/management` shows the Translations tile.
- `/contacts` and `/admin/who-does-what` go to `/no-access`.
- **Contradicts the item's "nothing else":** `/residents` opens its page shell (search, filters) for that login, with **0 residents** listed. Row access holds (nothing readable), but the page itself is not card-gated. `/residents/export` and the record were not pressed. Not changed here; for the planner to file.

## What still blocks a second translated language (not built)

1. `locales` in `src/lib/i18n/locales.ts` is the two-element const `["en","th"]`. Left untouched on purpose: flipping it without the migration half-enables a language.
2. `translations` holds one target language per field: `target_lang` checks `in ('en','th')` and `translations_one_per_field` omits `target_lang`. Needs a migration.
3. Dictionaries and `platform_content` (0441) are per-language files and columns.
4. Language scoping must itself be a card, one per language, since a role or login column is forbidden. Not built; it should wait until a second language is wanted (`check-cards-count` also needs the catalogue and database to move together).
5. Whether an outside contractor may read the source prose is Lutan's to settle when one is hired.
