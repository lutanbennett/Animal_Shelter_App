# Files page: browse the index, not the Drive tree (#fbrow, stage 1)

**Why the index.** Drive does not know what a card is: walking folders would list a Medical folder to anyone who opens the page.

**The view.** `file_index` (0494) unions `attachments`, `project_photos`, `maintenance_photos` and `community_outing_photos`. It is
`security_invoker`, so each table's own select policy (card and shelter) decides every row; `select` only. `files.browse` opens the page
and grants nothing else. Columns: shelter_id, area, owner_type, owner_id, group_id, group_name, category, date_taken, uploaded_at,
uploaded_by, file_name, media_kind, drive_file_id. "By owner" means the record a file hangs off, not the uploader; blood test,
procedure and visit files sit under their resident. `file_index_groups` is the per-owner count the page pages through.

**Left out:** pointer columns on records (profile photo, logos, labels, covers), site, shop and merch pictures, memes, reels, donation
receipts, foundation papers, pending and unsorted uploads. No size column: the index stores none.

**Medical photos.** The table's policy asks `photos.resident_medical`. The item's done-when asks for `photos.medical_add`, so the view
requires **both**. Effect: a login with View medical sees Medical photos on the resident's page but not in Files. If that is not wanted,
drop the one `or (select has_permission('photos.medical_add'))` condition.

**Uploader names** come from `app_users` under its own rules; a login that may not read it sees a dash. Not widened.

**Stage 2** is `where` and `group by` over the view (month on `date_taken`, else `uploaded_at`, saying which). For `#shqta` it gives file
counts per area, owner and month, **not bytes**.

**Not proven:** thumbnails served from a shelter's own Google account (no `DRIVE_CREDENTIALS_KEY` locally). Performance of the per-row
rules was not measured: dev holds about 40 files.
