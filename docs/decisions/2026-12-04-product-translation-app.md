# The product site's words join the translation queue: app half (`#ptxlq`), 2026-12-04

Migration `0477_approve_platform_translation.sql`, harness `supabase/harness/approve_platform_translation.sql` (raises `HARNESS OK ptxlq approve`),
applied to dev from this branch. Built from the specification in `2026-12-04-product-translation-schema.md`; where it differs, this file says so.

## What was built

1. **The Worker fault, one query.** `worker/translations.mjs` now sends `or=(shelter_id.is.null,shelter_id.not.in.(…))` when a shelter is closed. The
   test in `worker/translations.test.mjs` has a closed shelter and a platform row in one fixture, applies PostgREST's semantics to the query it is sent, and
   was shown to **fail on the old code and pass on the new**.
2. **The interpreter card (deliverable 5).** Lutan's answer was not in this session, so the recommendation was taken: activity `translations.product`
   (yes/no, sort 95) and card `approve_product_translations` ("Approve product site translations"), holding `translations.view` (the screen opens on it)
   and `translations.product`. Count 69 → 70 (`check-cards-count`, `cards.test.mjs`); `check-card-grants` proves the database equal to `cards.ts`.
   **To switch to `translations.manage` instead:** change the argument of `has_permission` in the two functions below and the two `can()` calls in
   `src/app/management/translations/actions.ts` and `page.tsx`. The gate is a card either way; `is_product_admin()` is never the gate for the approve press.
3. **`approve_platform_translation(p_id, p_text)` and `clear_platform_translation(p_id)`.** Ask `has_permission('translations.product')`, touch only
   `table_name = 'platform_content'` rows. **They are deliberately left owned by `postgres`**, and are in `scripts/lib/tenancy-catalogue.mjs` `ALLOWED` with that
   reason: under `rls_definer` they would be bound by 0476's `shelter_scope_update`, whose null-shelter arm is for a product administrator, and would refuse the
   very card holder they exist for. No aal2 is asked, matching the shelter approve it mirrors (a direct update asks none).
4. **`product_admin_platform_translation_status()`** (read only, `is_product_admin()`, owned by `rls_definer`): the console holds no card, so it cannot read
   `translations` through the card policies. It is how `/platform/content` shows each line's queue state. Registered under `database.declared`, with
   `product_admin_set_platform_content`'s restated body.
5. **Retiring `platform_content.th`, step 1 only.** `product_admin_set_platform_content` ignores `th` (an insert writes `''`, an update leaves it). The console
   editor, mirror and FAQ editor show the Thai read-only, with the queue state, and send English only. `loadProductPage` selects the view's `translations` and
   `ProductEntry.th` is now the **approved Thai or `''`**, so `productText()`, `faqItems()`, the mirror and every page read the queue without being rewritten.
6. **Management → Translations, "Product site" section.** `ProductSiteTranslations.tsx`, drawn from `translations` rows named through `public_platform_content`.
   Platform rows are filtered out of the shelters' record-by-record queue. `approveTranslation` / `clearTranslation` look at the row's `table_name`: a platform row
   asks `translations.product` and goes through the new functions; every other row keeps `translations.manage` and the direct update. Neither card can touch the
   other's rows (the database refuses it too). The section takes `canApprove` (default false); a login with only `view_translations` sees the words and their state
   and **no button and no textarea** (driven, below).
7. **The console stays read-only and has no card** (deliverable 7): it shows state through the status function; the interpreter is not on the PADMIN list.

## `productText()`'s fallback (deliverable 8): checked, not assumed

The view carries approved rows only (`private.approved_translations`), and the harness proves it: after an English edit the row is `stale` and
`public_platform_content.translations` is **null**, so the page shows the English, never out-of-date Thai. A pending or draft row is also absent. The unit
test `a line with no approved translation has no Thai…` pins it.

## Consequences worth knowing

- **A Thai visitor now sees English on a line until a person approves its Thai**, where before the console's typed Thai went live at once. Dev's 335 existing
  lines carried over approved (0476), so nothing changes on day one. A line **created or edited from now on** is queued, machine-drafted by the Worker (`TRANSLATE_REVIEWED_DAILY` = 20 a day), then approved.
- **The FAQ's eight seeded questions** have their Thai in the dictionary only. The first FAQ save writes their English rows, which queue (16 lines), and until
  approved the Thai page shows the English for them. The Thai typed text is no longer carried by the save. Accepted by the specification ("its 'Thai is blank, showing English' note becomes the queue's status").
- A console save that is English only no longer needs the Thai a line had: the old column is simply left unread.
- Product pages touched by deliverable 3: **none of `about`, `cooper`, `features/[slug]`**. They read through `productText()`/`loadProductPage`, which changed underneath them.

## Proof

- `node scripts/run-harness.mjs supabase/harness/approve_platform_translation.sql` → `HARNESS OK ptxlq approve` (card holder approves; a `translations.manage`-only login
  and anon are refused; a shelter row is untouched; stale hides the Thai; status read gated; the console save ignores `th`). The harness sets `request.jwt.claims` for every
  authenticated and anon block.
- Driven (`playwright-core`, `scripts/lib/driven-session.mjs`, port 3009): `--cards approve_product_translations` saw the Product site row, typed Thai, pressed Approve, reloaded and
  read it back as *Approved* with the text; the public view then served it. `--cards view_translations` saw the same row with 0 buttons and 0 textareas. The proof row was deleted afterwards.

## Step 2, not done here

`alter table platform_content drop column th` and re-creating `public_platform_content` without `th` is a **later migration, after this release is live in production**
and nothing reads `th` any more (verify with `grep -rn "\.th\b" src/lib/site src/app/platform`). It is nobody's this batch.

## Found, not fixed

Nothing outstanding in the files touched. `check-card-grants` ran green on dev.
