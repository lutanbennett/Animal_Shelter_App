# The product content console is a mirror of the pages (#pcedt)

Lutan, 2026-12-01: *"This page needs to be a mirror of the pages just editible, the current layout is completely unusable"*, and,
the requirement that caught him out, that the words that come from the app must be on that page too. Cooper's page had complete
shipped text in both dictionaries and exactly one saved row (`photo`), so the old editor showed a live page as blank.

**What was built.** `/platform/content` now shows one product page at a time (home, the six feature pages, Cooper's page) laid out
the way a visitor sees it: kicker small, heading large, body text, photograph with its upload control. Each piece of text is
editable where it sits. `src/lib/site/product-mirror.ts` builds the list of slots from the same walk the pages use
(`homeShape`, the feature subtree, Cooper's five lines) so the console and the page cannot disagree about which lines exist.
The old list editor stays, collapsed, as **Other lines**, with the add-a-line box.

**The words shown are the effective words.** Each slot's English and Thai go through `productText()`, which is the function
`cooperText()` and `overlayProductText()` are both built from: the saved row where there is one, otherwise the dictionary's own
string. No second resolution was written, so a line shows here exactly what the public page shows. A small label under each line
says whether it is *The app's own wording* or *Your wording*; **Back to the app's wording** deletes the row.

**5(a), two languages.** One language at a time, chosen by an English/Thai switch at the top (it starts in the language of the
console). Not two columns, which is what was called unusable. A row always stores both languages, so a save writes **both
effective values**: editing the English of a line that has no row yet stores the dictionary's Thai beside it. Writing a blank Thai
instead would make the Thai page show English (`productText` falls back to English for a blank Thai), which is the opposite of
what an English-only edit means. The one exception is a row that already exists with a blank Thai: it stays blank, and the line
says Thai visitors are shown the English.

**5(b), a page with no content yet.** There is no such page among the pages the product draws: each has dictionary words, so
each opens full. Cooper's page is the page with no photograph, and it shows its complete text with a banner that says it is not
on the website yet and why. A page name nobody reads (a new page typed into *Add a line*) has nothing to mirror until some page
file reads it, so it is listed under Other lines.

**Photographs** are the picture itself with Upload / Replace / Remove on it, and a line under it saying what it does. Cooper's
says that uploading his photograph is what publishes his page. The words under a photograph are its description for people who
cannot see it (the row's own text, as before).

**A stored row the mirror cannot place** (no page reads it: the seeded `bands.4.slug` style lines, a retired key) is kept, not
dropped: it appears under Other lines, marked as shown on no page, with Remove, exactly as before. Nothing is deleted by this change.

**Access.** Unchanged and not a card: the page is behind the product-administrator list and the same four server actions. Every
control is drawn only when `hasTwoStep()` is true, which is the check those actions make. No role is read by name.

**Not changed:** the public product pages, the actions, the migrations, the colours (existing tokens only).

Screenshots of the real screen, English and Thai, are in `docs/decisions/2026-12-02-content-mirror/`.
Driven proof (headless Chrome, aal2 sign-in on dev, port 3023): edited Cooper's English kicker, saved, reloaded, read it back;
the Thai kicker still read its own wording; **Back to the app's wording** returned it. The photo upload press itself was not
driven (it needs Drive); that action is unchanged.
