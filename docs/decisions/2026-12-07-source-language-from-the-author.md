# 2026-12-07 — a text's source language comes from its author where the alphabet cannot say (#mulng, detection)

`queue_translations()` took the source language from `detect_language()`, which only separates Thai codepoints from `A-Za-z`. A Vietnamese sentence would have been filed as English. Migration `0499_source_language_from_author.sql` replaces that one call with `private.source_language(text, shelter)`.

## The rule

1. **Thai script means Thai.** No other language here is written in it.
2. **Otherwise the author's language**, if the shelter publishes in it (`shelters.languages`).
3. **Otherwise the shelter's first language that is not Thai** (English for `{en,th}`).

For today's two languages the result is the same as before. The difference appears with a second Latin-script language.

## How the database learns the author's language

A request header, `x-author-lang`, sent by the server-side client (`src/lib/supabase/server.ts`) from `getLocale()`, and read as `current_setting('request.headers')`: the mechanism `x-shelter-id` already uses. It grants nothing; a forged value only mislabels the sender's own text, and a language the shelter does not publish is ignored.

The "author's language" is their **interface** language. It is a stand-in, not a statement about what they typed.

## Shapes rejected

- **The author's language alone, overriding the script.** The brief's example (Thai text, English author, queued as English) is this shape. Not built: bilingual staff type Thai on an English screen, and that text would go to the translator labelled English. The brief also ruled that outcome out, so the two instructions conflicted and this follows the prohibition.
- **A column beside the text.** `translations.source_lang` exists but is what the trigger writes, not an input. An input would be a column per translatable table and a picker on each form. It is the right next step if the stand-in proves wrong.
- **The shelter's first language alone.** Wrong whenever staff write in both. Kept as the fallback.

## Which writes carry the header

- **Carry it:** every write through `createClient()` (server actions and route handlers).
- **Do not, and take rules 1 and 3:** the service-role client (`createAdminClient()`), which includes the anonymous and signed-in adopter updates (`src/app/adopter-update/actions.ts`, `src/app/adopt/update/actions.ts`); scripts and migrations; anything run in SQL. A Vietnamese adopter at a shelter whose first language is English would be filed as English. Revisit with the first Vietnamese shelter, along with the order of `shelters.languages`.

## Limits

- An author whose interface is Vietnamese and who types English is filed as Vietnamese.
- An author whose interface language the shelter does not publish is ignored.

## `detect_language()`

Kept, unchanged, now used only as the Thai-script test. Its other callers are one-off backfills in applied migrations (`0056`, `0057`, `0059`, `0166`) and superseded definitions of `queue_translations()` (`0056`, `0397`, `0476`, `0490`). None of those runs again.

## Proof

`supabase/harness/translations_source_language.sql`, ten cases through the real trigger on dev. Before the migration, case 1 failed: `expected vi -> en,th, got en -> th,vi`. After: `HARNESS OK source language`. `translations_per_language.sql` still passes. A maintenance job edited through the app sent `x-author-lang: th` on its `PATCH` (a temporary log line, removed).
