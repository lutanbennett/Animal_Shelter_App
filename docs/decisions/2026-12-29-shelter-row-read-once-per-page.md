# The shelter's row is read once per page (#sblog t2)

`shelterRow(shelterId)` in `src/lib/shelter-settings.ts` is a React `cache()` around one `select("*")` of the shelter's own
row. The names, region, languages, Drive folder, shelter key, storage-connection check, sign-in buttons and shelter
addresses all read it. `loadUnitList()` no longer asks for `units` without a session.

- **`*`, not a column list:** a column a database does not have yet then fails only its own reader, not all of them.
- **1.5 second guards kept** for the sign-in buttons and the addresses, as a race on the shared read.
- **`getSession()`, not `getUser()`,** to decide whether to ask for units: it reads the cookie only and adds no request.
  It grants nothing; the database still decides what is returned.
- **Not changed:** cron, calendar sweep and settings screens keep their own reads. Outside a page render `cache()` does
  nothing, so route handlers (a photo request) still read the row once each.

## Measured on dev (requests to `shelters`, counted by wrapping `fetch` in `next dev`)

| Page | Before | After |
|---|---|---|
| signed out: `/`, `/about` | 4 | 1 |
| signed out: `/login` | 5 | 1 |
| signed in: `/`, `/about` | 4 | 1 |
| signed in: `/home` | 13 | 3 |
| signed in: `/my` | 12 | 3 |
| signed in: `/residents` | 15 | 5 |

The 3 and 5 are dev only in part: `/api/pi-status` is answered by the Worker in production, but on dev it renders the 404
page, which reads once each time (two per page load). The other two on `/residents` are photo requests. So each page render
reads the row once. Signed-out `units` requests went from 1 per page to 0. Visible text of those ten page loads was
identical before and after, apart from another stream's test enclosure names on `/residents`.
