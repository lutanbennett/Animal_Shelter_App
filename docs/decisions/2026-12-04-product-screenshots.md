# Real screens of the app on the product site, from an invented shelter (#shwpr)

**2026-12-04.** `/platform/features/residents` now shows three captured screens of the actual app under "See it in the app":
the residents list, one resident record, and the same record at phone width, each captioned. Nothing else on the product site
changed.

## Which page got what, and which got nothing (deliverable 5)

| Page | Gets | Why |
|---|---|---|
| `features/residents` | list, record, phone | The page is *about* those two screens, and it already carried the drawn mock, so a visitor sees the idea (mock) and then the proof (the app). |
| `about` | nothing | Its first band already has the mock and it is the pitch page; three tall dark screens would push the claims below the fold. |
| `cooper` | nothing | An origin story. A product screen would break what is the only personal page on the site. |
| `enquire` | nothing | A form. Anything beside it competes with the one action. |
| `faq` | nothing, and **left alone** | `product-translation-app` owns this page this batch. A phone shot of the record could sit by the "where are records kept" answer; **for the planner to consider**, not done here. |
| other `features/[slug]` (medical, adoptions...) | nothing yet | The capture script is built for more screens; each page's screens are a follow-up, since a medical or adoption screen needs its own invented data. |

## Verdict: did it land? (deliverable 6)

Looked at on the dev server at desktop width and the phone-width captures themselves. **It works, with one honest reservation.**
The app is dark and the page is cream: the screens read as real software windows on a warm page, not stock images, and the
captions say what each shows. The record is tall, so it is cropped to its top (profile and first cards) rather than shown whole.
The reservation: the cream-on-dark contrast is strong, and the record shot shows "3 missing" immunizations in red, which is
true to the app but is not what a shelter sells. Keep for now; revisit when Lutan has seen it. At 375 px the three figures stack,
phone shot last, no horizontal overflow seen.

## The silent screen capture (deliverable 7)

Declined, as expected. One line: a recording of "log a weight" would show the *act*, which the three stills do not, but a video is a
new asset class (weight, hosting, autoplay, captions, the data rule frame by frame) and earns its own item.

## The data rule (deliverable 4)

Every image comes from an **invented shelter made by the script**: "Sunrise Paws (demo)", key `product-screens-demo`, six residents
named after kitchen things (Biscuit, Mango, Pepper, Olive, Noodle, Ginger) with invented bios. The login is that shelter's own
disposable admin (`dev-signin.mjs admin --shelter product-screens-demo`), so no other shelter's row can appear in the list. The
capture is clipped to the page's `<main>` so the header (shelter name, signed-in email) and the browser tab title are outside the
frame, and the Next.js dev badge is hidden. Nothing is blurred or redacted. All three images were opened and read after the run,
edges included. **Re-read them every time the script runs.**

## How to re-run it (deliverable 2)

```
node scripts/product-screenshots.mjs --seed            # makes the demo shelter, prints its DEV_SHELTER_ID
DEV_SHELTER_ID=<that id> npm run dev -- --port 3010    # the dev server, not the login, picks the shelter
node scripts/product-screenshots.mjs --port 3010       # signs in, captures at 1280x800 and 390x844, writes the three PNGs
node scripts/product-screenshots.mjs --remove          # deletes the demo shelter (optional)
```

The PNGs live beside the page (`src/app/platform/features/[slug]/screens/`) and are imported, not put in `public/`: the proxy
gates files in `public/` behind sign-in unless they are on the public-path lists (the site's own `/cooper-jaidee-icon.svg` bounced
to `/login` in dev), and a bundled import needs no such entry. Dev only: the script refuses any project but the dev ref.

## Captions and the translation queue (deliverable 8)

The captions, alt texts and heading are dictionary strings in **both English and Thai** (`about.features.residents.screens` in
`en.ts` and `th.ts`), so no Thai-shaped hole. The page walks that subtree through `overlayProductText`, so a `platform_content` row
for page `feature-residents` and a key such as `screens.list.caption` overrides it; **no rows were seeded** (adding them is a
production write, and the dictionary is the fallback by design). The keys neither start `src.` nor are named `order`.
Whether the queue picks them up is `product-translation-app`'s mechanism; not touched here.

## Release note (deliverable 10)

`n/a`: public product-site page only; no shelter screen changed.
