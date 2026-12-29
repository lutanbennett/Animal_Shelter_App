# 2026-12-29: two language lists per shelter, app and website (#lngav t1)

- Migration 0658 adds `shelters.app_languages` and `shelters.website_languages`, both filled from `languages`. They decide which
  language buttons the app (login pages included) and the public website draw.
- **`languages` is kept, as what text is translated into: the union of the two**, written by both write functions.
  `queue_translations()` and `source_language()` need no change, and a language offered in only one place is still translated.
  Removing a language from one list loses nothing; removed from both, a translation is dropped only when its text is next edited
  (0490's behaviour, unchanged), by which time it is stale.
- English is always on in both: it is the default and the fallback, and a check constraint says so.
- The console sets both (Contact tab of a shelter; product administrator at aal2). The shelter's own Languages card on
  Website > Contact stays until #lngav t2 removes it, and now sets the website list only.
- **Buttons only.** A visitor whose cookie, phone language or `/th/` address names a switched-off language still gets it, with the
  other buttons as the way back. A list of English alone draws no switcher, unless the person is on another language.
  Not covered: the `/th/` mirrors, hreflang and the sitemap still list Thai when the website has it off.
- **Visible on day one:** nothing changes in the lists, but buttons now follow them, so Lao disappears wherever the list did not
  have it (Lanna).
- No shelter (the product host) or a failed read offers every language, as before.
- Production needs migration 0658 **before** the code is deployed: the console page fails without the function.
