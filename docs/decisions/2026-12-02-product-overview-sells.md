# The Overview says what a shelter gets (#herom, #diffs, #objin; #pcost left open)

**Headline chosen:** *"Make sure nothing about an animal is forgotten"*, taken from the outcome already written on Cooper's page. The eyebrow is now the position (*"Built for the shelters the big systems forgot"*) and the lead names the mechanism (the shelter names its own jobs). The category words stay in the page title and meta only. **Rejected:** *"Run your shelter, not your paperwork"* (promises less, sounds like every competitor); *"One place for every animal"* (describes, does not promise).

**Three blocks, directly under the hero, in this order:** records stay in the shelter's own Google account (moved up, no longer a second band); each person sees what their job needs (the card system, said by what it does, no role named); runs on the phones staff already carry. They are the existing `claims` array grown to three, so the console overlay still works.

**Questions inline, low on the page:** how staff sign in, where records are kept, where photos go. **One source of truth:** the Overview does not copy the answers; it reads them from the FAQ's own `items` by position (`PRODUCT_FAQ_ON_OVERVIEW` in `platform-features.ts`) and links on to the FAQ. If the FAQ is reordered, that one constant is the thing to update.

**Price (#pcost) is NOT answered.** A "What it costs" section says it is a mission recovering running costs, with a small monthly contribution; no figure, and not "contact us". A `priceLine` key (dictionary or console row, both languages) shows under it only when filled, so the figure drops in without a rewrite. The figure is Lutan's.

**Stored rows override the dictionary.** `home` rows for `kicker`, `heading` and `lead` (seeded by 0442) lay over these words, so **production keeps the old headline until those three rows are edited in /platform/content** (or a migration updates them). I updated the dev rows. Claims 0 and 1 had no rows. For this reason the release note is `n/a` for now: it would not be true on the day it ships.

**Thai** was written by Claude and wants a Thai speaker's eye (weekly read, #y1dqu). The dev hero picture is a 74-byte placeholder, which is why the box is a plain orange block in the screenshots.
