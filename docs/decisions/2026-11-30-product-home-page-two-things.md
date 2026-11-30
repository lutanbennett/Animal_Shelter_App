# The product home page leads on two things (#cjtwo)

**Date:** 2026-11-30. **Item:** `#cjtwo`. **Page:** `src/app/platform/about/page.tsx` (cooperjaidee.org's home).

## The two things, in Lutan's words (2026-11-30)

> **(1) It runs the shelter** — every animal's record, where they are, their medical history, their food
> and their medicines, and the money.
>
> **(2) The records stay yours** — the photos and receipts sit in the shelter's own Google account, so
> they are reachable whether or not they stay with CooperJaidee.

Settled by him; not to be re-opened, and no third claim added. On the page they read:

- **It runs the shelter.** Every animal's record, where they are, their medical history, their food and
  their medicines, and the money, in one place, kept up to date by the people doing the work.
- **The records stay yours.** The photos and receipts sit in your shelter's own Google account, so you can
  reach them whether or not you stay with CooperJaidee.

Claim (2) is kept to exactly photos and receipts (they are stored through the shelter's own Drive
connection, `shelter_drive_credentials`). It is **not** widened to "all your data" or "export anything".

## The shape

Hero (unchanged) → the two claims side by side → **one short feature list** ("What it does") → who it is
for → join. The six alternating bands with a mockup each are gone.

**The feature list is the six existing subjects, each linking to its own feature page:** resident records,
medical care, adoptions and fostering, volunteers and staff, a public website, donations/receipts/expenses.
Every one has a built screen and a built feature page.

**Left off the list, on purpose:** a whole-data export (one exists only for offboarding, `#offbd`, and is
not a product feature); a visitors' map (does not exist); the assistant, the merchandise shop, purchasing,
appeals, cashflow and the in-app manual (built, but each already sits inside one of the six feature pages,
and adding them would make the list long again, which is what the item asked to undo).

## How the menu and the feature pages keep working

The `bands` array in `admin.productAdmin.about` is **left in place** as the single source for both the
mega menu (`ProductNav`, matched by slug) and the new short list. They read the same names and lines, so
they cannot drift apart. The feature pages read `features.<slug>` and are untouched. Band 0's `mock` is
still drawn in the hero when no hero photo is set; bands 1–5's mocks are no longer drawn anywhere.

The `readMore` key is removed from both dictionaries: nothing reads it any more.

## The `platform_content` rows (`0442`)

**The database wins on a live page.** `overlayProductText()` (`src/lib/site/product-content.ts`) lays each
row over the dictionary string with the same dotted key, and the dictionary is only the fallback. So:

- **The claims and the list heading are NEW keys** (`claims.0.name`, `claims.0.text`, `claims.1.*`,
  `featuresTitle`). No row exists for them, so the dictionary is what a visitor reads. A product
  administrator can override them later by adding a line with that key in `/platform/content`.
- The hero (`kicker`, `heading`, `lead`) and the `bands.N.name`/`bands.N.text` rows are still read and still
  drawn, so nothing about them changed.

**Orphaned rows: 56 per environment, DELIBERATELY LEFT.** `home` / `bands.1.mock.*` to `bands.5.mock.*`
(55 rows: still walked by the overlay because the dictionary keeps the mocks, but no longer drawn) and
`home` / `readMore` (1 row, no longer read). Why left:

1. **They are inert.** Nothing a visitor sees comes from them; deleting them changes no page.
2. **Deleting them is a write on three databases**, production included, and production is mid-release
   today. A migration is not this stream's (another stream holds the slot this batch), and the console's
   delete is one press per row: 56 presses × 3 environments.
3. Band mocks are the natural pictures if the list is ever illustrated again.

**The cost of leaving them:** `/platform/content` still lists those 56 lines as editable, and an edit to
them shows nowhere. For the planner to decide whether that is worth a one-file cleanup migration in a
later schema stream.

## Nothing contradicts the item

`grep -c 'slug:' en.ts` still reads 7 (the six bands plus an unrelated `page: (slug: string)` line), because
the array stays as the menu's source. The item's proof clause counted bands
in the dictionary; the thing that changed is that the page no longer draws them as six bands.
