# The Translations page shows only the shelter's own words, and its counts match What is waiting

**2026-12-21. Backlog `#lblsh` t2, t6, t7 and `#rvhub` t4. Migration 0591 (dev only).**

- `label_translations()` now filters, for every registered table with a `shelter_id`, to shelter-less rows, this shelter's rows, or a trusted
  caller (the timer). It stays `security definer` and owned by `postgres` (decision 2026-12-11). `features` has no shelter column and is unfiltered.
- `label_sources` and `label_drafts` are joined on the shelter as well as the row id, here and in `private.waiting_counts_for()`.
  Why: `site_content` ids repeat across shelters, so a join by id alone paired one shelter's row with another's source and draft (3 too many missing on dev).
- Prose: a `draft` (a machine wrote it, nobody has read it) is a proposal a person can approve, so it counts as proposed on the page and in
  What is waiting. `pending` is missing, `stale` is stale. Before, the page counted drafts as missing and What is waiting counted them as missing too
  but never as proposed; both now agree.
- `label_translations_for(text)` (0512) is dropped: no caller in `src`, `scripts` or the checks, and it failed for every caller.
- The `labels_with` execute grant: left as 0576 set it (approving works on dev); not widened.
- Proof: `supabase/harness/translation_counts_harness.sql` (page numbers equal waiting numbers before and after approving one, no foreign rows) and the
  read-only check `label-translations-by-shelter`. The shelter's waiting graph will step on the day this ships, because drafts move from missing to proposed and the over-count goes.
