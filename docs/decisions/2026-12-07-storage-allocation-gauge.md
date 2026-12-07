# The storage gauge for a shelter on platform storage (#shqta)

A gauge for a conversation, never a limit. No upload path reads the allocation; nothing refuses, archives, deletes or emails.

- **One ledger, not a size column per table.** `drive_file_sizes` (0496) is keyed by Drive file id and written by
  `DriveClient` (upload, replace, copy, trash, delete) plus the three resumable-upload finish routes. It also counts files
  no photo table points at (logos, bills, generated PDFs), and a deletion through the app leaves the total.
- **Route (b), not a nightly walk.** The page sums rows. `scripts/backfill-file-sizes.mjs` walks the tree once; it is
  re-runnable and never overwrites an existing size.
- **"Measured" means:** the sum is taken when the page loads; the tile gives the date of the last full walk, or says there
  has not been one. A file deleted by hand in Drive, or inside a folder trashed whole, stays counted. Re-running the
  backfill adds missing files but does not remove stale rows. Files in Drive's own trash are not counted.
- **Trend:** bytes added in the last 30 days, of files still held. It does not see removals, so it is not net growth. No
  snapshot table: nothing needs a new scheduled writer yet.
- **Breakdown:** `storage_breakdown()` groups the card-governed `file_index` by area and year (security invoker), so it
  covers only files hanging off a record; the total covers more. The Files page is unchanged.
- **Platform storage** means `uses_environment_google` and no live credentials row of its own, the same decision as
  `decideCredentials()`. Any other shelter keeps the whole-account reading.
- **Who:** the status page is Admin only (no card), unchanged. The allocation is set on the platform console by a product
  administrator at the second step.
