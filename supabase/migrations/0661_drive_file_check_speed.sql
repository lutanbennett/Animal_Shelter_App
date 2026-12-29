-- consumer: src/lib/photos/drive-access.ts, src/app/api/videos/[fileId]/route.ts, src/app/api/documents/[fileId]/route.ts
-- #phorg t7: pictures were slow for signed-in people when a page asked for many at once (production 2.3 s average, 2026-12-29).
-- attachments had no index on drive_file_id, so every check (is_public_drive_file, can_see_drive_file) read the whole table and ran
-- its row policies on each row, and public_resident_cards read it once per resident. With 12 checks at once on dev and 5,000 extra
-- rows: median 5.1 s before. See docs/decisions/2026-12-29-picture-check-index.md.
-- An index only: no function, view or policy changes, so no answer can change. No card added, no role named. Re-runnable.
create index if not exists attachments_drive_file_idx on attachments (drive_file_id);
