# Trial: send one page only the wording it uses (#pgown t6), 2026-12-31

## For Lutan: the figures

**How it was:** every page fetched one file holding the whole app's wording in the reader's language: **193 KB in English,
233 KB in Thai** (compressed). The browser keeps it afterwards, so it mostly costs a first visit.

**Trial page:** the public list of animals (`/adopt`). It is the page a first-time visitor on a phone is most likely to
open, and it uses very little wording in the browser.

| On `/adopt` | English before | English after | Thai before | Thai after |
|---|---|---|---|---|
| Wording file sent | 193 KB | 4.5 KB | 233 KB | 5.4 KB |
| All page code sent (JavaScript) | 428 KB | 240 KB | 468 KB | 241 KB |
| Buttons working, slow phone (middle of 3) | 6.2 s | 5.2 s | 7.5 s | 5.2 s |
| Buttons working, fast connection (middle of 3) | 1.6 s | 1.4 s | 1.5 s | 1.5 s |

The page's words and pictures appear at the same time as before (the server sends them ready written); what gets sooner is
the moment the buttons, menu and form respond. A visitor who then opens another page fetches the whole file at that point,
so someone who browses on has downloaded about 5 KB more in total.

**My recommendation: do the rest of the public website, not the staff app.**

- **Public website (29 pages):** one shared small file for all of them, about 9 KB in English and 10 KB in Thai, so moving
  between public pages fetches nothing extra. About the size of this change: a few lines plus the list of parts, and the
  test extended to the other pages. One stream.
- **Staff pages (about 220):** not worth it. Every one carries the menu, the header and the assistant, which need large
  parts of the wording, and staff browsers already hold the file after the first page. It would mean a list kept by hand for
  each page, where a missed entry breaks that page.

## How it works

- `src/lib/i18n/page-words.ts` lists the parts `/adopt` reads (`common`, `header`, `websiteUpdate`).
- `scripts/build-content.mjs` writes those parts per language to `.page-words/` (not committed).
- `I18nProvider` loads that file on `/adopt` (and `/th/adopt`, `/lo/adopt`) in a built browser, and the whole language
  everywhere else. The server and `next dev` are unchanged. The dictionaries' text is untouched.
- `page-words.test.mjs` fails if a component on the page starts reading a part that is not listed. It reads the source for
  `t.<part>`, so a part reached some other way (`const { x } = t`) would slip past it.

## Measurement

Production build (`next build` + `next start`) on the development PC, dev data, signed out, headless Chrome with an empty
cache each round, three rounds. "Slow phone" is 150 ms delay, 1.6 Mbit/s down and a processor slowed four times.
"Buttons working" is the moment React has attached to the page. Sizes are compressed bytes on the wire. Machine load was
28% before the "before" run, 76% just after it and 40% after the "after" run, and the two were not interleaved, so treat
timings to about half a second; the byte counts are exact. The Thai slow-phone gain held in every round (7.4 to 7.6 s
before, 4.7 to 5.4 s after); English overlapped in one (5.9 to 6.3 s before, 4.7 to 6.5 s after).

Also checked on the built app: from `/adopt`, `/th/adopt` and `/adopt?species=Dog`, pressing through to another public
page loaded the whole file, showed the page with no console errors, and Back returned.

Not checked: the deployed Cloudflare Worker and the Pi.
