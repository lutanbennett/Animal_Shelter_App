# The manual names pages, not menu paths (#nvsix t9)

**Decided 2026-12-23.** Since PR #2695 the sidebar opens six hubs and the Operations and Management links are gone, so
"Management → Suppliers" described a menu that no longer exists. The manual now names the page by its own on-screen
title ("the Suppliers page") and, where the way in matters, a hub. Chapter titles (Operations, Management, Settings) stay:
they are the old pages, which are not removed here.

- 165 lines of `src/lib/manual/en.ts` rewritten, plus the same paths in the user-visible strings of
  `src/lib/i18n/dictionaries/en.ts`. Release notes in `releases.ts` are history and untouched.
- `src/lib/manual/no-menu-paths.test.mjs` fails if the manual names "Management →", "Operations →" or "Settings →" again.
- Done by a script on a list of page names; every residual `→` was read by hand. Not done: Thai text, code comments
  (e.g. `src/app/management/**` doc comments), manual screenshots (a full rerun is planned later).
