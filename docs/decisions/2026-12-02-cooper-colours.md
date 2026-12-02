# Cooper's colours: nudge the production accents onto his coat (#cjcol)

2026-12-02. All three surfaces (website, shelter app, platform console), a nudge not a repaint, the app stays dark. Those were the item's recommendations; no reason to depart.

## Sampled values
Source: the Cooper page photograph (`/api/photos/<id>` on the test site, fetched through a signed-in dev session because the public site is under construction), 3024x4032 JPEG, downsampled to 64 px and bucketed in headless Chrome. Dominant coat colours: golden tan `#a87548` (3.3%), mid brown `#754d2d` (3.8%), dark brown `#492e1a` (5.2%), `#634229`, cream chest `#d8c1a6` / `#e9d4ba` (18% together). The rest is background (black sofa, white blind).

## What changed (production values only)
| Token | Before | After |
|---|---|---|
| dark `--primary` / hover | `#ff9f0a` / `#ffb340` | `#e0a064` / `#ecb887` (coat tan, lightened to sit on near-black) |
| light `--primary` / hover | `#a84a07` / `#8a3c05` | `#8a5429` / `#6b3f1d` (coat brown) |
| site `--site-action` / hover | `#b4461f` / `#8a3416` | `#8a5429` / `#6b3f1d` |
| site `--site-footer-link` | `#f2a27e` | `#e0b585` (cream-coat tint) |

Copies of the same colours kept in step: `THEME_PREVIEW` (`themes.ts`, checked by the contrast script), home-icon palette, the resident archive page accent, the `BodyToolbar` action swatch.

## The four themes
- `dark`: primary moved (above). `light`: primary moved. `contrast`: untouched, accessibility theme. `magenta`: untouched, it is a deliberate non-Cooper choice.
- Env blocks `data-env="dev"` (teal) and `data-env="uat"` (indigo): untouched, both app and site. Confirmed in the dev screenshot, which stays teal.

## Found, not fixed
The item said only two files under `src/` name a Tailwind colour directly. A grep finds ten or more (`medical/weight`, `feeding-list`, `PhotoGallery`, ...). They are status/semantic colours, not the brand accent, so were left alone.

## Contrast
`node scripts/check-theme-contrast.mjs`: before, every pair passed (three known near-colour notes). After, every pair passes; the only change is the dark zone-chip accent now being dE 7.1 from orange instead of 5.0, better. No bar lowered. (The first run failed only because THEME_PREVIEW still held the old hex.)

Screenshots: `2026-12-02-cooper-colours/` (production values shown by removing `data-env` in the dev page).
