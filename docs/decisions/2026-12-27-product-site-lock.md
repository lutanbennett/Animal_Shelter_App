# The product site has its own lock, and only a product administrator gets past it

2026-12-27 · `#cjlck` · branch `claude/cooper-site-lock`

**Asked for by Lutan 2026-12-27:** *"Can we also lock the cooperjaidee website for now, I want to finish the build to a 1.0.0
state before we advertise the product"*, and *"Set it up with same access controls that we use for the lannacareforanimals
website with only admins to cooperjaidee being able to get in"*.

## What was open

Search engines were already told to keep out (`PLATFORM_SEARCH` is `closed`), but nothing kept people out: the product home,
the feature pages, the questions, the spending page and the enquiry form all answered a signed-out visitor on
`cooperjaidee.org`. A shelter's lock (`PUBLIC_SITE`, `shelters.public_site`) says nothing about the product site, by design.

## What was built

- **`PLATFORM_SITE`, a Worker var** (`isPlatformSiteLocked`, `src/lib/public-site.ts`). Where `PLATFORM_HOST` is set, which is
  every deployed environment, only the exact word `open` opens the site: unset, empty and a typo all mean locked. Under
  `next dev` only `locked` closes it. Set to `locked` on test, UAT and production.
- **The gate is in the proxy** (`src/lib/supabase/proxy.ts`), before the shelter's own rules. It covers every product page in
  every language, any address under `/platform/features/`, the enquiry form and the site's own pictures
  (`isLockableProductPath`, `src/lib/platform-features.ts`).
- **Who gets in is `is_product_admin()`**, the list of people behind the console. Not a card and not a role: that list sits
  outside the card system by Lutan's decision of 2026-11-18. Anything but a plain yes from the database is a no.
- **The product home still answers**, with an "under construction" page of its own (`ProductLocked.tsx`), as `/` does for a
  locked shelter: Google's consent screen may point at it. A stranger asking for any other page is sent to sign in; a login
  that is not on the list is sent to that same page, never to `/login`, which would send it straight back.
- **A locked site is never for search engines**, even if `PLATFORM_SEARCH` is switched to `open`.

## What stays reachable, on purpose

Sign-in, the console (its own check), the shelter chooser, a shelter's download link, `/privacy`, `robots.txt`. The enquiry
form's action is unchanged: a form somebody already had open when the site was locked still records, so nothing is lost.

## To open it

Change `PLATFORM_SITE` to `open` in `wrangler.jsonc` for production and release. `PLATFORM_SEARCH` is a second, separate choice.

## Proof

Driven in headless Chrome against `next dev` with `PLATFORM_SITE=locked`, English and Thai: signed out, signed in as a login not
on the list, and signed in as a product administrator. `src/lib/platform-lock.test.mjs` holds the switch and the list of pages.
**Not proved here:** the deployed Worker and the Pi with the real host; that is a look after the release.
