# The rest of a shelter's own words (#hrotx, 0484)

Lutan, 2026-12-04: "once deployed I want them to own it." Pattern copied from 0481 (`0481_hero_words.sql`).

## Fields (all on `site_content`, nullable, one per language; blank or null = the dictionary string, per field and per language)
- `footer_name` / `footer_name_th` — the footer's name line, every public page (was `home.footerOrgName`).
- `meta_title` / `meta_title_th` — home page window and search-result title (was `home.metaTitle`).
- `share_description` / `share_description_th` — the description in search results and shares, on `/` and on the pages that fell back to `home.shareFallback`. Wins over the tagline when set; with it blank the tagline still wins, as before.
- All six, plus 0481's three hero pairs, are now in `translatable_labels` (0166, group `website`), so a Thai draft queues the ordinary way. The insert is in 0484 with the columns.
- Settings → Website, Contact tab (same form as the hero fields). The form already picks `updateSiteContent` or `proposeSiteContent` by card; nothing special-cased, no new approval step.

## Open question 1: the `{shelter} Foundation` placeholder
Built: **the shelter replaces the whole line** (widen, never narrow). `{shelter}` is filled only in the dictionaries (`shelter-prose.ts`), so a typed value is shown as typed; a shelter wanting "Happy Paws Rescue Foundation" types it. Replacing only the name inside the template would force "… Foundation" on a shelter that is not one.

## Open question 2: do `metaTitle` / `shareFallback` changes show, and how fast?
Measured on dev (no edge cache, `Cache-Control: no-store`): saved on Test Shelter 2, the next load showed the new title, description and footer; Lanna's page, on the same code, kept the dictionary wording. **Not measured on a deployed Worker.** From `worker/index.mjs`, anonymous public pages are edge-cached for `CACHE_TTL_SECONDS = 600`, so expect up to 10 minutes per data centre (crawlers and the share card read the same cached page). Social platforms cache their own previews on top, outside our control.

## Found, not fixed
- `home.heroLead` (the paragraph when the tagline is blank) still says "near Chiang Mai". The tagline is already editable, so no column was added; `#hrotx` stays open for this alone.
- `home.shareFallback` is still Mae Wang wording for a shelter that fills neither field, and Lanna's own `/` description today comes from its tagline. A new shelter should fill the fields.
- `en.ts` other lines name Mae Wang (adopt list description ~9297, an address placeholder): not on the item's list.
- `/privacy` carries no Mae Wang wording (checked); `/about`'s English starter said "in Mae Wang, near Chiang Mai" and now does not (Thai never did).
- Test Shelter 2 has no roles; the proof signed in on its throwaway Admin. The proof wrote the three values into its `site_content` (disposable dev data).

## Renamed 0482 → 0484
PR #2090 took 0482 and 0483 on main while this was built. The file was renamed to `0484_shelter_own_words.sql` and re-applied to dev (re-runnable). **Known drift on the dev project only:** `schema_migrations` still holds a row for `0482_shelter_own_words.sql`, matching no file. It was left alone on purpose (no row deleted). Production and UAT never saw either name.
