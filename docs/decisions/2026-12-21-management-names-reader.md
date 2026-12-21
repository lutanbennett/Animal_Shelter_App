# A name-only reader for the Files page (#rvhub t8, migration 0596)

**Fault:** `/management/files` read `app_users` for the uploader's name. That view opens only for the cards that work with logins (`private.works_with_logins()`, 0263), and `files.browse` is not one of them, so a login holding only that card saw a dash for every uploader.

**Choice:** a new name-only function `file_uploader_names(uuid[])` (0596), copied from `upload_uploader_names` (0595). It asks exactly one activity, `files.browse` at read, the same one the Files list itself asks (`file_index` select, 0568/0584). It returns id and display name only, never the email, reads `private.app_users` (own shelter only, 0395), is revoked from `public` and `anon`, and is recorded postgres-owned in the tenancy catalogue with its reason.

**Why not widen `login_display_name` (0370) or `upload_uploader_names` (0595):** each answers for its own screen's activities (translations cards; upload-type cards). Widening a card's reach is forbidden, so each screen gets a function asking its own activity.

**recurring-jobs is NOT changed, and that is a finding, not an omission.** `recurring.manage` (and the other recurring and maintenance cards) are already in `works_with_logins()`, so that screen can read `app_users` today. Its three reads also need `archived_at` and `role_key` (eligibility, who can be given a job), which a name-only reader cannot supply, so a names function would not replace them.

**Page falls back** to the old `app_users` read when the function is missing or returns nothing for a row, because production gets the migration before the code.

**Proof:** `supabase/harness/file_uploader_names.sql` (card holder gets own-shelter names only, no email, no card nothing, anon refused); passed on dev. A driven headless-Chrome page load as a login holding only `browse_files` showed 0 files (the index lists only what the login's other cards also open), so no name could be shown there: the harness is the proof.
