# Cooper's page: the words are written, and the photograph publishes it (#cpstr)

Decided 2026-12-01 by the `cooper-page-content` stream. This changes the rule in `2026-11-25-cooper-page-route.md`, which made a typed
`heading` line the thing that published the page and seeded no words.

## Where the words live: the dictionaries, with the console over them

The page's words are `t.admin.productAdmin.cooper` in `en.ts` and `th.ts` (`kicker`, `heading`, `story`, `description`, `photoAlt`).
`cooperText()` in `src/lib/site/cooper-page.ts` reads each one from a console line (page `cooper` in /platform/content) where there is
one, and from the dictionary otherwise. So Lutan can rewrite any line in the console without a release, and the page is never empty.

This follows `#cjfaq` (PR #1983), which put the Questions page's words in the dictionaries rather than the content store. It differs in one
way: the Questions page reads only the dictionary, while this page keeps the console overlay the route already had, because the story is
Lutan's to correct and he asked for it to be his. **No database rows were seeded** (seeding would need a production write that is not a
stream's; a dictionary default needs none).

## No photograph, no page

**The page is published only once a photograph is uploaded on the `photo` line** (`cooperHasContent()` now asks for the photo, not the
heading). Until then `/platform/cooper` is not-found, the sitemap leaves it out and the product menu does not list it, exactly as before.

Why: I read the rendered page with only the words. It reads correctly (the layout falls back to a single narrow column), but a tribute to
a dog with no picture of the dog reads as unfinished, and the item itself says to keep it unpublished until the photo is filled. A page
that waits is better than one that looks half-built. When the photo arrives the page goes live with no code change.

**What Lutan does:** open the console → Platform → *Edit the product site's words and photos* → *Add a line* → page `cooper`, key
`photo` → upload the picture → save. The line's English text, if he types any, becomes the picture's description for screen readers;
left blank it reads "Cooper".

## What was deliberately not said about Cooper

The record says only that he was Lutan's dog, that he has died, and that the product and the `.org` address carry his name. The page
says that and nothing more. **Not stated, because not known:** his breed, his age, when or how he died, where he came from, what he was
like, whether he was a rescue, and any link between him and the Chiang Mai shelter. Any of these can be added later by typing a `story`
line in the console. The shelter facts used (a rescue shelter near Chiang Mai, used there every day) are already on the public site.

The small line above the title avoids the product name, because it is shown in capitals and would read "COOPERJAIDEE".

## Navigation

Left to `#pmega`, which already draws the menu entry only when `cooperHasContent()` is true. The one change to `ProductNav.tsx` is that
the entry's label now comes from `cooperText()` (console line, else dictionary) instead of the console line alone, so it is not blank
when the heading has not been typed. No second link was added.
