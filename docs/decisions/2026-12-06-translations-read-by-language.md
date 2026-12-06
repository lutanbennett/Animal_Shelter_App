# 2026-12-06 - the translations READ path asks for a language (#mulng)

`0490` made `translations` unique per (table, row, column, **target_lang**) and left reading unfinished. This
is the read half. **No language is added**: `locales` is still `["en","th"]`, no dictionary, no shelter set to a third.

## What the read path did before (MEASURED on dev, not inferred)

- **Public views.** Every `public_*` view builds its `translations` jsonb through ONE function,
  `private.approved_translations(table,row)` (0056, moved by 0082), which did `jsonb_object_agg(column, {lang,text})`.
  With Thai and Vietnamese both approved for one resident field the result was `{"bio": {"lang":"vi","text":"VI-text"}}`:
  **one language kept, the other dropped, no error, and which one is arbitrary.** (Harness:
  `supabase/harness/translations_read_by_language_before.sql`.)
- **Signed-in loaders.** `loadTranslations()` read every row for the ids and filled a `Map` keyed `row:column`,
  so a second language's row silently overwrote the first.

## What it does now

- **`0493`** rewrites `approved_translations()` to `{column: {<lang>: text}}`. One function, so no view is edited.
  Re-measured after applying: `{"bio": {"th": "TH-text", "vi": "VI-text"}}`.
- `PublicTranslations` is `Record<column, Record<lang, text>>`; `localizedField()` reads `[column][locale]`, so a reader gets its
  own language or the original, never another language's text. `approvedThai()` and `/enclosures` follow the shape.
- **`loadTranslations(supabase, table, ids, lang)` takes the language as a required argument with no default.** Staff reading
  pages (`maintenance`, `enclosures`, my-tasks) pass their `locale`. **The editor panels** (admin website, facility map, contact,
  supplier, resident, project, maintenance detail) have no language in hand and show the translation beside the English:
  they pass `"th"` explicitly, each marked `#intpl`, because **choosing a language in an editor is the per-language-card work,
  not this stream's.** That is a visible literal where there used to be an invisible assumption.
- **Rollout safety:** code from before this change reads `.lang` on the new shape, finds nothing and shows the original. New code
  on the old shape does the same. Neither shows another language's text.

## Does anything read a translation with NO language in hand?

Checked: the Worker writeback and the translation queue read **a row, which carries its own `target_lang`**, so they need no argument.
`translation_queue` and the management Translations page list rows of every language by design. Nothing else found that cannot
name a language. The only callers without one are the editor panels above.

## The three two-language assumptions

1. `localeFromAcceptLanguage()` derives from `locales` (a non-default entry matches by name or `name-`); the default is the fallback.
2. `PLATFORM_KEEPS` derives its `/<locale>/platform/...` entries from `locales` and the page list. `site-hosts.ts` now imports
   `./i18n/locales.ts`, so `tsconfig.json` gained `allowImportingTsExtensions` (safe: `noEmit` was already on).
3. **Worker cache key: NOT changed, and it is not a two-way choice on the locale value** - it already keys on the cookie /
   Accept-Language value, but a `/th/` PATH is recognised by `thPathRest()` literally, and that literal prefix is `#hrotx`'s
   (every public page data driven). Left alone on purpose.

## Detection (`detect_language()`): RECOMMENDATION, nothing built

It counts Thai codepoints against `A-Za-z`, so Vietnamese (Latin with diacritics) reads as English. **Recommend: the language
comes from the person entering the text, not from the text.** Reasons: (a) Latin-script languages (English, Vietnamese, Indonesian...)
cannot be told apart by a codepoint count, and a statistical detector is a dependency or a metered call that is wrong on short
fragments such as a dog's name or a one-line note, exactly what this app stores; (b) the app already knows the author's
language (their locale / the shelter's `languages`), which is the stronger signal; (c) a wrong guess here silently queues a
translation in the wrong direction. Build: the writing form or trigger passes `source_lang` from the author's locale, and
`detect_language()` stays only as the Thai-script check for imports. That is a separate stream; this one did not touch it.

## #intpl

Partly unblocked: the schema (0490) and now the read side exist. Still needed: a language picker in the editor panels (the `"th"`
literals above) and the per-language card design.
