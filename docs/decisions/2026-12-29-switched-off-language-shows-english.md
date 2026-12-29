# 2026-12-29: a switched-off language shows English (#lngav t3)

- Buttons already followed the lists (t1). Added: the language SHOWN is the chosen one only while its place offers it, else English
  (`offeredLocale`). The cookie and the `/th/` address are not rewritten, so switching the language on again restores the choice.
- Place is decided by path (`languagePlace`): public pages and `/adopter-update` use the website list, everything else (login
  included) the app list. The proxy says which in `x-locale-place`, overwriting anything a client sends.
- The root layout is not re-run on a client-side navigation between app and website, so it hands the provider the CHOSEN
  language and the provider applies the same rule per path.
- A side effect: text saved while the app shows English is tagged English (`x-author-lang`).
- Not covered, as in t1: `/th/` addresses, hreflang and the sitemap still list Thai when the website has it off (those
  pages now show English).
