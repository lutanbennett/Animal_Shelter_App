# The hero's words belong to the shelter (`#hrotx`, migration 0481)

**Lutan, 2026-12-04:** *"everything on the pages is data driven"*, *"and all sub pages"*, *"if we are going to advertise that they are given a website we need to make sure they have control of it"*.

## What was built

The home hero's eyebrow, place line and headline are settable at Website → Contact, beside the tagline, **one box per language**.
Storage: six nullable columns on `site_content` (`hero_eyebrow`, `hero_place`, `hero_heading`, each with `_th`), read through
`public_site_content` (view re-created, columns appended). **A migration was needed**: site content is columns, not key/value rows, so
there was nowhere to put a new key. Drafts (`propose_website_draft`, 0315) accept any real column, so the approval path needed no change.

## Language shape (the one decision)

As the item recommended: a value per language, and **fall back per field and per language**: `pairedText(locale, en, th) || dictionary`.
Th reader + only English set → the shelter's English (the existing `pairedText` rule, same as the tagline). Nothing set → today's
translated dictionary string, so no shelter is un-translated. The Thai dictionary string is kept. The eyebrow override is the whole line
(the shelter types its own name), because "Foundation" is the part that was wrong.

## The line between product and shelter

The test: can a visitor read a sentence, name, place or mark that is about THIS shelter, and can the shelter change it without a release?
Button labels, form prompts, errors, "Meet the animals", the how-to-help card bodies are the product talking and stay in code.

## Sweep (the fifteen)

Dictionary read, not pages. **Moved (this PR):** `/` hero eyebrow, place, headline.
**Shelter's words, still in code (next stream):**
- `/` `home.heroLead` fallback and `shareFallback` / `metaTitle` name "Mae Wang, Chiang Mai"; a Phuket shelter's search result says Mae Wang. Needs a place field (the hero place could feed it).
- Every public page: `home.footerOrgName` = "{shelter} Foundation" (footer, `PublicFooter.tsx`), same fault as the eyebrow.
- `/about`: the fallback body in `sitePages` names "a registered Thai foundation in Mae Wang"; page text itself is already editable (site_pages), only the unedited default is Lanna-specific.
- `/privacy`: "{shelter} Foundation runs this website..." in the policy default.
- `home.howToHelp` copy ("Every animal leaves vaccinated and sterilised", "Many of our animals will live here for life") makes claims about the shelter; judged borderline-product, listed not moved.
**Nothing is the shelter's / already data-driven:** `/adopt`, `/foster`, `/volunteer`, `/donate` (own photos, alt, channels already editable; wording is product), `/campaigns` (appeals are rows), `/our-work` (projects are rows), `/friends`, `/shop`, `/events` (rows), `/services` (site_pages), `/r` and `/e` (a resident's/enclosure's own record; only product chrome beyond the shelter's own data).
This sweep read the dictionaries and grepped for place and name strings; it did not open every page component, so a hard-coded string in a `.tsx` would be missed.

## Not done, said plainly

Hero Thai/English boxes are in the Contact tab (where the tagline lives), not Home. The new fields are not registered in `translatable_labels` (0166), so the Translations page does not queue Thai drafts for them; Thai is typed by hand. `#hrotx` is left open, reworded to the list above.
