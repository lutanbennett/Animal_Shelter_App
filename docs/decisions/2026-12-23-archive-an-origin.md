# Archive an origin (#ostry t5) - 2026-12-23

- **Shape copied from suppliers and contacts:** `group_origins.archived_at` and `archived_by` (migration `0611`). Active = null.
- **No new policy and no function.** `group_origins`' update policy already asks `has_permission('reference.origins')` (0609), so archive and restore are ordinary updates under the `edit_origins` card. Nothing is hard-coded and nothing needed a registry entry or an `owner to` line.
- **Only the intake picker filters.** `src/app/residents/new/page.tsx` adds `archived_at is null`. The resident page loads its origin by id, so an archived origin still shows there with its story link and media (t3, t4); the origins screen lists archived rows only behind a "Show archived" toggle and marks them "Archived on <date>".
- **Archiving never detaches residents.** It touches only the origin row. Restore clears both columns and the origin is offered again.
- **Controls:** the Archive/Restore button on the origin page is drawn only when `can(perms, "reference.origins")`, the activity `setOriginArchived` asks.
- **Not done:** no archive reason (contacts have one; an origin's reason is its story). Dev has no resident linked to an origin, so the driven proof used an origin with 0 residents; the resident page's origin read has no archive filter (read from the code).
