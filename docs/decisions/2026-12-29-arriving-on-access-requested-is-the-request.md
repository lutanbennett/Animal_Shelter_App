# Arriving on /access-requested is the request (#pgchk t125)

Lutan, 2026-12-29, shown the page: it was useless if it did not request access; keep it simple, thank the person, say it is
logged, and how it reaches an administrator is a backend matter.

Since CR-02 (2026-12-25) a login with no role anywhere is on no shelter's Security list, so the page's claim that it was had
become false, and only its button asked. Now the page writes the `shelter_access_requests` row itself (service role, the
session's own user id and the server's shelter) and the button and its server action are deleted.

- A declined request is not reopened by arriving. Lutan: *"Add ask again - limit of three times per day"*, *"per email address"*.
  The count is kept on the login's `app_metadata` (one login per address, service role only), so no migration.
  The first, automatic request is not counted; the day is the shelter's.
- An archived role here is not a new request. An adopter is redirected to its own page and logs nothing.
- Writing during a page render is deliberate: the write is idempotent (`ignoreDuplicates`) and reached only by this address.
- New sign-ups are off on production (`#nwsgn`), so a person with no login never reaches this page.
