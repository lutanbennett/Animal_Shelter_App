# 2026-12-06 — the translation table holds one row per field AND language (#mulng, structural half)

Lutan, 2026-12-04: *"additional languages - if we sell the product to a Vietnamese shelter they will want Vietnamese language support. This doesn't need to be done straight away but we need to structurally prepare for this"*. This stream removes the assumption that there are exactly two languages. **It adds no language:** `locales` is still `["en","th"]`, no dictionary was added, and no shelter was given a third language.

## What changed (`0490_translations_per_language.sql`)

- **The key is `(table_name, row_id, column_name, target_lang)`** (`translations_one_per_field_lang`). The old `translations_one_per_field` is dropped.
- **A third place was blocking a third language, and the brief did not name it:** `translations_source_lang_check` and `translations_target_lang_check` pinned both columns to `en`/`th`. Replaced by `translations_lang_format` (a 2–3 letter lower-case code). `translations_langs_differ` stays.
- **`queue_translations()` fans out.** It was the only live caller of `other_language()`; the other files were one-off backfills (`0056`, `0057`, `0059`, `0166`) or earlier definitions of the same function (`0056`, `0397`, `0476` itself). It is replaced with 0476's body plus: targets = `private.translation_targets(source, shelter)`; rows for a language no longer targeted are deleted; one upsert per target against the new key. `other_language()` is dropped.
- **THE ARBITER IS THE HIDDEN COST OF WIDENING A KEY.** `on conflict (table_name, row_id, column_name)` stops resolving the moment the key changes ("no unique constraint matching"). Measured on dev: three live functions carry that text, but `propose_label_th` and `record_label_sources` conflict on **`label_drafts` and `label_sources`, different tables**, so only `queue_translations()` is affected. `scripts/check-map-rooms.mjs` (a harness script) wrote the old target and was updated. Old migrations keep the old text and are not edited.
- **Reached by the harness, not by reasoning:** a function created in `private` by the migration runner is owned by `postgres`, while `queue_translations()` is owned by `rls_definer`, so the trigger got *permission denied for function translation_targets*. Fixed with a grant to `rls_definer` in the same file (0490 was unmerged, so it was `--forget`-ed on dev and re-applied; that also proved it re-runnable).

## Where a shelter's languages live: a column, `shelters.languages text[]`

Open question 1. **Chosen: a column, default `{en,th}`, non-empty, shape-checked.** Why: the set is small, every read is "this shelter's list", a join table would need its own policies, grants and card, and a rule that decided *who may add a language* would be a design decision this stream should not make in passing. `shelters` is granted to `service_role` only, so the column is not readable by `anon` or `authenticated` and reaches code through functions. **If a shelter ever needs per-language settings (a label, an order, an enabled-from date) that is the day to move it to a join table.** `platform_content` belongs to no shelter, so with a null shelter the fan-out uses the deployment pair `{en,th}`.

## Existing rows (open question 2)

Counted on dev (`qxkmhwybjggxvsfxsxbd`) before and after applying 0490: **566 rows, 566 `target_lang = 'th'`, 566 distinct fields, 341 approved, content hash of `(id, status, text)` identical before and after** (`bfb99ed4…`). Nothing was lost; the widened key admits them unchanged.

## Proofs

- Harness `supabase/harness/translations_per_language.sql` (passes by raising `HARNESS OK translations per language`): a field carries `th` and `vi` rows together; the same field+language twice is refused; a malformed code and source = target are refused; the fan-out for the default pair, a three-language shelter and a one-language shelter; an empty list is refused; the trigger queues one Thai row, an edit leaves one row, a Thai source flips the target to English and removes the Thai row. **It proves nothing about shelter scoping or anon** (no claims are sent).
- Driven on dev with headless Chrome: a maintenance job saved through the real form queued `pending` Thai rows for its title and description; an approved Thai title read back on `/maintenance/<id>` with the `th` cookie; editing the title through the form left exactly one row for it, `stale`, with the Thai text kept.

## Detection: stays automatic for now, and that is a recorded limit

`detect_language()` compares Thai codepoints with `A-Za-z`. Vietnamese is Latin script with diacritics, so a Vietnamese sentence would be detected as English. **Recommendation: when a Vietnamese shelter is real, move detection to the person typing** (a language picker on the field, defaulting to the shelter's first language), because script counting cannot separate two Latin-script languages. Not built.

## The three translation cards stay language-blind

`view_translations`, `propose_translations` and `translations` still grant by activity, with no language in them. **The access question (can an interpreter act on Vietnamese only?) is still open and was not answered here.** It belongs to `#intpl`; `src/lib/permissions/cards.ts` was not touched.

## Found, not fixed

- **The public views' `translations` jsonb is one language per column.** `private.approved_translations(table, row)` builds `{column: {lang, text}}`, so with two approved languages on a field one overwrites the other. It has to take a language (or return `{column: {lang: text}}`) before a second language is approved. Path: `private.approved_translations` (0082/0086), read by `localizedField` in `src/lib/translations/localize.ts` and every `public_*` view.
- **`loadTranslations()` keys by `rowId:column`** (`src/lib/translations/queries.ts`), so a second language row would overwrite the first in the map. Same fix: ask for a language.
- **`platform_content` holds `en`/`th` as columns** (`#ptxlq`); not touched, and `0476` still works because it only calls the trigger function.
- The Worker (`worker/translations.mjs`) passes `source_lang` and `target_lang` straight to the engine with no filter; confirmed and left alone.

## `private.translation_targets` is security INVOKER, on purpose

First written as `security definer`; the `hard-coded-security` CI check (rightly) fails a definer function that calls no card or Admin function. It does not need to be one: it only runs inside `queue_translations()`, owned by `rls_definer`, which can read `shelters`. Changed to invoker, re-applied to dev (`--forget` then apply), harness green, `prosecdef = false` read back.
