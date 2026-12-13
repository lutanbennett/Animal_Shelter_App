# 2026-12-13: the release email carries each shelter's own logo

Lutan, after `0.57.0`'s three release emails all wore the product mark: *"I think the rule is if there is no shelter logo it
reverts to the product logo otherwise it's the shelter logo on mail"*, then *"Yes, do it"*.

## What changed
`scripts/deploy.mjs` was the one mail path that did not use `chooseMailLogo()` (`#mlogo`), because it runs on the developer's
machine and cannot import `shelter-settings.ts`. `scripts/lib/release-mail-logo.mjs` supplies the same three reads over PostgREST
(the deploy's own `rest()`), and `routeReleaseMails` takes an optional `logoUrl` on each shelter. The product administrators'
mail keeps the product mark; it is no shelter's.

- **A hosted URL, not an attachment.** `#rmaud` left the logo alone because inlining means changing how mail is sent. A URL needs
  no change to the relay. This supersedes the 2026-12-12 wording on `#rmaud` that the logo be inlined, for *showing* it; whether
  to inline for speed stays open (`#rmaud` tasks 7 and 8).
- **The mail's own host is tried first**, then the shelter's recorded hosts; a host counts only if it resolves to that shelter.
- **Each read gives up after 10 seconds** and ends in the product mark, so a picture cannot hold up or lose the mail.

## Proved, and not
- On dev (2026-12-13), the two shelters with a logo got their own URL (`200 image/png`), every other shelter the product mark.
- **No delivered release mail has been seen through this path.** The next major release that mails is the first (`#rmaud` task 10).
- A recorded address that does not answer would still give an empty image space: the limit `#mlogo` accepted, unchanged.
