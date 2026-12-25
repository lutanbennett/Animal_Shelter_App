# CR-30, CR-51, CR-23: failed reads, staged-file move, website-update attach

**CR-30.** `src/lib/db/rows.ts` adds `rows(result)`: throws on a database error, returns `data ?? []`. Now used or inlined (throw on `error`) on: medical inbox and its item page, animal reports, platform console, merch order page, the dashboard placement history loop, `loadPendingPhotos`, the three approval loaders, `loadSpecialDiets`, `loadPublicResident`, `loadDeliveryCosts`. `setResidentProfilePhoto` now refuses with the usual database message when its read fails, instead of skipping both refusals.

**Left, with the reason (for the planner to file):** `memes/make` (four reads, each a different grid), root `page.tsx` (public home: a throw there takes the public site down, so a missing gallery should stay quiet; needs a decision), `maintenance/[id]` and `residents/[id]/[section]` (many reads, only some drop the error; a later sweep), and the ten pages that check some reads and drop others (translations, bills, ...).

**CR-51.** `attachWebsiteUpdate` no longer recomputes the staging month from `uploaded_at`. It asks Drive for the file's real parents (as the medical inbox move does) and removes those. The put-back on a refused record re-adds those same parents. The upload centre (`api/uploads/[id]/attach`) has the same shape with a window of seconds; not changed here (found, not fixed).

**CR-23.** Everything after the update insert is in a `try`. On failure with no photo filed, the update row is deleted; with some photos filed, the submission is settled as attached (the update exists with them) so a second press cannot copy it. The error is rethrown either way. Checked errors on: the resident folder id write, the submission-file link write. A database function doing the whole attach in one transaction would still be better (found, not fixed; no migration in this batch). **Left unchecked:** the other awaited writes the finding counted (36) were not swept; the donations clean-up deletes (`management/donations/actions.ts:138,149`) are not touched here.

Not exercised against a failing database or a real month-boundary Drive move; reasoned from the code.
