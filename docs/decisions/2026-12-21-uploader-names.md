# Uploader names on Uploads not yet filed (#rvhub t7, migration 0595)

**Fault:** `/uploads/waiting` read `app_users` for the uploader's name. That view opens only for the cards that work with logins (0263), so a login whose cards read an upload type but not `app_users` saw a dash on every row. Admin worked only through its bypass.

**Choice:** a new name-only function, `upload_uploader_names(uuid[])`, rather than widening `login_display_name` (0370, translations cards only; widening a card is forbidden) or adding a name column to `document_uploads`.

- **Card test:** the same activities `document_uploads_select` asks (0551): `bills.record`, `bills.all`, `stock.delivery`, `medical.blood_tests`, `medical.visits` (read), `photos.resident_add`, `photos.shelter_add`. If a login may read any type of upload, it may read the names; nobody else gets anything. Admin passes through `has_permission()`'s admin flag, unchanged.
- **Returns** `id` and `display_name` only. The name is the full name, else the part of the email before the `@`; never the address.
- **Shelter scope:** reads `private.app_users`, which already limits a login to its own shelter (0395), so another shelter's people come back as nothing.
- **Grants:** `security definer`, `set search_path`, revoked from `public` and `anon`, granted to `authenticated` and `service_role`. Signed out is refused.
- **Page falls back** to the old `app_users` read when the function is missing or returns nothing for a row, because production gets the migration before the code.
- **Proof:** `supabase/harness/upload_uploader_names.sql` (card holder gets own-shelter names only, other shelter nothing, no email, no card nothing, anon refused). Also driven in headless Chrome with a login holding only `record_bill`: names show.
- **Found, not fixed:** `src/app/management/files/page.tsx` and `src/app/management/recurring-jobs/page.tsx` read `app_users` the same way and work only because their own cards also open it. Task `#rvhub` t8.
