# The product site's words join the translation queue: schema half (`#ptxlq`), 2026-12-04

Migration `0476_platform_content_translations.sql`, harness `supabase/harness/platform_content_translations.sql`
(`node scripts/run-harness.mjs …` raises `HARNESS OK ptxlq schema`). Option (a) of the item, built. Applied to dev.
This file is the specification `product-translation-app` builds from. Step zero: all four facts re-read off the dev database
(`translations.shelter_id` and `row_id` NOT NULL, `platform_content` with no uuid, `label_drafts.row_id` text) and the gap was open.

## What exists after 0476 (final names)

- `platform_content.id uuid not null default gen_random_uuid()`, unique index `platform_content_id_key`. `(page, key)` stays the primary key.
- `translations.shelter_id` is **nullable**, with `translations_shelter_unless_platform`: `shelter_id is not null or table_name = 'platform_content'`.
  Every other table keeps 0397's rule through that check (proven: a `residents` row with a null shelter is refused).
  The column default `current_shelter_id()` is kept on purpose; the queue trigger now states the shelter itself.
- `translatable_fields`: `('platform_content', 'en', 'reviewed')`. Tier `reviewed`, so the Worker's `TRANSLATE_REVIEWED_DAILY` (20 a day) applies.
- `queue_translations()` re-cut (0397's body plus two changes, below). Triggers `platform_content_queue_translations`
  (after insert or update of `en`) and `platform_content_drop_translations` (after delete).
- `public_platform_content` gains `id` and `translations` at the end (`{"en": {"lang":"th","text":"…"}}`, approved rows only, via
  `private.approved_translations('platform_content', id)`). Existing columns, including `th`, are unchanged.
- Backfill: 335 of dev's 336 rows had English and Thai, and arrive **approved** (`engine = 'human'`, `reviewed_source_text` = the English beside them).
  An English-only row would arrive `pending`; dev has none.

## Open question 1, answered: did `queue_translations()` need re-cutting? Yes, two changes

1. **The shelter.** It took `coalesce(row.shelter_id, current_shelter_id())`, and `platform_content` has no `shelter_id`, so a save made
   with any shelter header on the request would have stamped a shelter on a product row. It now uses `null` for `platform_content`.
2. **Rows that are not sentences.** The FAQ (`#fqcon`, 2026-12-04) stores its list in `platform_content` as key `order` (a JSON array in `en`) and
   provenance notes as `src.<id>`. Left alone they queue for a Thai translation of a JSON list. **The trigger and the backfill skip key `order` and any key
   starting `src.`.** Convention for the app half: a platform key that is not reader-facing prose must be named `order` or `src.*`, or else it is queued.

## The finding that was not in the brief: the queue's definer functions are bound by 0392

`queue_translations()` and `drop_translations()` are owned by `rls_definer`, which is a member of `authenticated`, so 0392's restrictive
`shelter_scope_*` policies apply to them (the table's `definer_all` permissive policy lets them through, the restrictive ones then
decide). Measured with the harness: with an `anon`/`authenticated` JWT, `drop_translations()` deleted **nothing** for a null-shelter row
(silently: an orphan queue row for a deleted line), and the `on conflict do update` re-queue would have raised. A harness with no claims hid it.
So 0476 restates the three policies (same shape as 0450's `write_requests`):

| policy | arm added | who |
| --- | --- | --- |
| `shelter_scope_select` | `shelter_id is null and table_name = 'platform_content'` | any signed-in login (so the card-governed Translations screen can show it) |
| `shelter_scope_update` | same, **and `is_product_admin()`** | a product administrator only |
| `shelter_scope_delete` | same, **and `is_product_admin()`** | a product administrator only |

Registered under `database.declared` in `docs/hard-coded-security-registry.json` (tenancy, not access); `check-hard-coded-security` is clean.
**Consequence the app half must not trip over: a shelter login holding `translations.manage` can READ a platform row but cannot UPDATE it
directly** (harness step 4 proves 0 rows). The existing approve code (`src/app/management/translations/actions.ts`) updates `translations`
directly, so it will **not** approve a platform row. See "The approve press".

## Open question 2, answered: how does the Worker see the row?

Database side is already enough: the Worker uses the service role, `is_trusted_caller()` is true, and 0392 stands aside (harness step 1 reads and
writes without claims). **The fault is in the Worker's query, not the database**: `worker/translations.mjs` line 186 adds
`&shelter_id=not.in.(<closed shelter ids>)` **only when a shelter is closed**, and SQL `NOT (null IN (...))` is null, so **the moment any shelter is closed,
every platform row vanishes from the pending query**, and while none is closed it works. Fix (app half, `worker/`): `&or=(shelter_id.is.null,shelter_id.not.in.(…))`.
Also in the Worker: the label pass loops per shelter and is irrelevant here; the draft write-back sends no `x-shelter-id` and needs none (service role).
There is **no separate headerless platform pass to write**, one query change is enough, plus a test beside `translations.test.mjs` that has a closed shelter and a platform row.

## How `platform_content.th` is retired

Two steps, both the app half's, so it is never a state where Thai is unread:
1. **App PR, same release:** the console editor stops sending `th` (English only; Thai appears as the draft/stale status beside it), `product_admin_set_platform_content`
   ignores `th`, and `productText()`/`faq-content.ts` read `translations -> 'en' ->> 'text'` from `public_platform_content`. `th` is still in the table and view, unused.
2. **Next migration (0477+, after the release is live):** `drop column th`, re-create `public_platform_content` without it.
**Transition hazard while both exist (now until step 1):** the editor still writes `th`, the site still reads `th`, and the queue runs beside it. A Thai-only edit does not touch
the queue; an English edit marks that row `stale` while the site keeps showing `th`. Harmless, and nothing reads the queue until the app half. Do not ship the Translations
screen's platform rows without step 1, or two Thais will disagree.

## The approve press (card-governed, per `#intpl`, not the console's PADMIN gate)

Landing screen: **Management → Translations** (`src/app/management/translations/`), a new section "Product site", for a login holding `translations.manage`.
Reading is already allowed by 0476. **Writing is not, on purpose** (a shelter manager must not be able to rewrite words every shelter's public site shows).
The app half therefore needs **a small second migration**: `approve_platform_translation(p_id uuid, p_text text)` (security definer, calls
`has_permission('translations.manage')`, aal as the existing approve, sets `text`, `status = 'approved'`, `reviewed_source_text = source_text`, `reviewed_by/at`, only for rows with
`table_name = 'platform_content'`), plus a reject/edit variant if wanted. **Decision to put to Lutan in one word, not a build blocker:** whether *any* shelter's
translations.manage holder may approve product text, or whether an **interpreter card** (his 2026-12-04 `#intpl` preference) should be the activity. Recommend the
interpreter card, created with that migration; the gate is a card either way, never `is_product_admin()`, never a role. The console (`/platform/content`) shows the
queue state read-only. Do **not** add a card for the console, and do not put the interpreter on the PADMIN list (`#ptxlq`, `2026-11-26-console-thai-accepted-unread.md`).

## `#fqcon`'s FAQ, and `productText()`

- The FAQ's `q.<id>` and `a.<id>` rows queue exactly like any other line (they have English). `order` and `src.<id>` are skipped. Its screen and `faq-content.ts`
  keep working unchanged through step 1 above; at step 1 they read the approved translation. Its "Thai is blank, showing English" note becomes the queue's status.
- **`productText()` fallback once a draft exists:** show **English** for `pending`, `draft` and `stale` (the view only carries `approved`, so this is automatic and
  matches the shelter pipeline: an approved row that goes stale falls back to the original, never to out-of-date Thai). Widen, never narrow.
- Not built, on purpose: a third language's scaffolding (`translations_one_per_field` is untouched, `#intpl`).

## Not changed here

`worker/`, everything under `src/`, `#y1dqu`. Backlog: `#ptxlq` stays open for the app half (do not tick).
