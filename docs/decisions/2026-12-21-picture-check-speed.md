# Opening a picture asks the database once, not twice (#phorg t5, migration 0592)

**Decided by the stream, 2026-12-21.** Raised by Lutan: if it is slow on test it is slow on production.

## What was measured (dev, signed in as a login with a role, a file id in no table, 20 repeats each, transaction rolled back)
- `is_public_drive_file` about 25 to 40 ms; `can_see_drive_file` about 12 to 18 ms. Of the sixteen public views, no one dominates: the three resident-profile views and `public_adoption_updates` cost about 2 to 3 ms each, `public_resident_cards` about 7 in one run, the rest under 1.5 ms. So the cost is the sixteen added up, not one view, not a missing index (each is an index or small-table lookup) and not a per-row shelter test.
- The larger cost the user pays is the **second round trip**: `serve-photo.ts` and the video route asked one function, waited, and asked the other. Signed out, a non-public id over the REST API: **two calls 262-285 ms, one call 144-146 ms**, same machine, same minutes (dev, light load; not a production figure).

## What changed
`drive_file_access(text)` (0592) returns `public`, `internal` or `none` by calling the two existing functions in the same order. The routes call it once (`src/lib/photos/drive-access.ts`), and fall back to the two old calls if the function is missing, so each side works with the other's old version (production gets the migration first).
- **It is plpgsql on purpose.** A first draft in plain sql gave every signed-out caller an error even for a public file, because a sql function has the permission of every function it calls checked as it starts and signed-out callers hold no grant on `can_see_drive_file`. `scripts/check-drive-file-access.mjs` caught it (16 disagreements for signed out). plpgsql checks at the call, so a public file never reaches the second function.
- Security invoker; no new definer shortcut; nothing widened; no card or role named. Caching is untouched: staff pictures stay `private, no-store`.
- **Not done:** making the public check itself cheaper (finding the row first in the base tables). The per-call database time is unchanged. It would mean rewriting the function everything depends on for a few milliseconds; the round trip was the bigger and safer saving. Left for the planner if production numbers say otherwise.

## Proof the answer never changes
`node scripts/check-drive-file-access.mjs`: for every Drive id on dev (up to 40 per column, plus ids that do not exist), the one call equals the two old calls, errors included, for signed out, service_role, one login of each real role, a login with no role and a login on another shelter. Zero differences. (An error from the old pair counts as "none": it was always a "no". Signed out gets "none" from the function itself, without calling can_see_drive_file, which public-views expects anon to be refused.) It fails when a draft is wrong (shown twice). Part two fails when a table or view with a `*drive_file_id*` column is asked by neither function and is not in its LEFT_OUT list with a reason; four are recorded as "not established".

## Measuring on production after the release
`pg_stat_statements` for `drive_file_access`, `is_public_drive_file` and `can_see_drive_file` since the release: calls and mean ms. Expect the calls to `can_see_drive_file` and `is_public_drive_file` from the photo route to fall to the direct ones only, and the total request time of `/api/photos/*` to fall by about one round trip.
