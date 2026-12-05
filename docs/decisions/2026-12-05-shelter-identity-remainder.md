# 2026-12-05 — The share picture and the hero default stop naming Lanna (#lcalg, #hrotx)

**Rule (from `2026-12-05-shelter-own-logo.md`):** a shelter's own mark, else the PRODUCT's; neutral product wording, never Lanna's.

## The two fixes
- `src/lib/site/share.ts`: `LOGO_PATH` (`/lca-logo.jpg`) is gone. `defaultShareImage()` is now hero photo, else the shelter's
  `logo_drive_file_id`, else `PRODUCT_MARK_PATH` (`/cooper-jaidee-icon.svg`). The JSON-LD `logo` and the article publisher logo follow
  the same rule (`articleJsonLd` takes an optional `logo`).
- **Twitter card size** used to be `image.url === LOGO_PATH`, meaning "is this the generic fallback?". It is now an explicit
  `card: "summary"` the fallback returns for both a logo and the product mark (both near-square); a hero photo or a caller's own
  image carries none and stays `summary_large_image`. The test asks the image, not a path, so it cannot drift from the fallback.
- `/cooper-jaidee-icon.svg` added to `PUBLIC_PATHS` and `LOCKED_PUBLIC_PATHS`: the proxy matcher does not skip `.svg`, so a crawler
  fetching it signed out would have been sent to sign-in. (Some crawlers do not render SVG; a shelter that wants a rich card uploads
  a logo or hero photo.)
- Hero paragraph: **the dictionary, not a column.** The tagline is already an editable per-shelter field (0481/0484); a second box
  would be two fields for one paragraph. `heroLead` (en, th) now drops "near Chiang Mai". Same family, same change:
  `home.shareFallback` and `home.metaTitle` (en, th) dropped "Mae Wang, Chiang Mai".
- No migration, no new control: `/admin/website` is untouched, so its card gating (`SiteSettingsForm` canEdit/propose) is inherited.

## Proof (test-shelter-2, dev, :3012, `DEV_SHELTER_ID` set)
No logo set: `/` serves `og:image` = `/cooper-jaidee-icon.svg`, `twitter:card` = `summary`, alt = the shelter's name, no "Chiang Mai".
**Logo-SET case NOT browser-proven:** I drove the Shelter logo upload at `/admin/website` as a login on that shelter and nothing was
stored: the page itself says "Photo storage is not connected" (that shelter has no Drive on dev). Code path is one branch
(`logo_drive_file_id` → `driveImageUrl`), the same call `loginLogo()` and the hero already use. `#lcalg` stays open for this alone.

## Sweep (`grep -rn 'lca-logo\|Mae Wang\|Chiang Mai\|Lanna' src/`) — added to #2086's list, which stands
| Place | Verdict |
|---|---|
| `AdoptPage`/`page.tsx`/`PublicNav` comments, `format.ts`, `contacts.ts`, `could-not-help.ts` (Chiang Mai time zone) | Comments or shelter-time facts: left. |
| `layout.tsx` comment, `shelter-names-default.ts`, `shelter-settings.ts`, `app-env.ts` | Recorded/explanatory, legitimately about Lanna: left. |
| `donations/issuer.ts` ("Lanna Care for Animals Foundation", Mae Wang address) | **Genuinely Lanna as a legal issuer of receipts** — but hard-coded, so another shelter's receipts would name Lanna. **Found, not fixed:** needs its own item. |
| `en.ts` `home.eyebrowPlace` ("Chiang Mai, Thailand"), `adopt.metaDescription` ("…Mae Wang, Chiang Mai"), `/about` starter, manual/product copy | **Shelter talking, default wording — found, not fixed** (filed as a follow-up); the product's origin story ("built for a shelter near Chiang Mai") is genuinely about the product and stays. |
