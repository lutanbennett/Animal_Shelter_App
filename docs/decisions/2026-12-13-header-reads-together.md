# The header's reads run together, and the logo id is kept a minute (#hdrsq)

**Measured first** (`next dev`, dev database, signed in, no other build running, CPU 28-35%, before and after interleaved over
three rounds; each figure the median of the round medians).

- Before: AppHeader took about 235 ms of a ~1,400 ms time to first byte. About 170 ms of it was `loginLogo()`, a
  `public_site_content` read just to learn the logo's file id.
- After: about 195 ms. The logo read is 5-12 ms. TTFB medians: `/my` 1401 to 1345, `/residents` 1477 to 1405,
  `/my-tasks` 1519 to 1476. The gain is small and close to the run-to-run noise: the header runs beside `NavPane` and the
  page, so it is not the whole critical path. Removing the header altogether was tried once under heavy load and gave no
  usable figure.

**Changed.** `Promise.all` in `AppHeader`; `shelterNames()` is `cache()`d per request (the layout, `getT` and the header
all ask); the logo file id is kept in memory for 60 s, keyed by shelter id (`src/lib/remembered.ts`). It is public
(`/api/shelter-logo` serves it signed out). Saving or removing a logo drops it in that instance; others follow within the
minute, and since the route serves the current logo whatever `?v=` says, a stale id shows no broken image.

**Not done.** The header's longest wait is now `my_permissions()` then the `roles.show_menu` read, which `NavPane` awaits
on the same page anyway. Nothing about permissions is cached across requests. Having `my_permissions()` answer
`show_menu` would remove a round trip but needs a migration. Passing the logo id from the Worker also needs one.
