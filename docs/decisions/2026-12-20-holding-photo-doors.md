# Holding a resident photo from the four remaining doors (#hldrs t1)

2026-12-20. Step zero: neither photo route nor `photos/add` nor the Upload Centre called `holdRecordUpload` (grep empty); the gap was there. 0578 already admits `resident_photo`, so no migration. Pattern: `2026-12-19-holding-photos.md`.

## What changed
- `/api/medical/residents/[id]/photos` and `/api/photos/shelter/[id]`: the Drive folder step is wrapped exactly as the staff route does. Every card, file and resident check still runs first, in the same order; only a disconnected shelter with a platform holding area holds (202 `{held:true}`); full or expired answer 503 in words; never-connected rethrows as before. `markUploadConnected()` after a working upload. Medical holds with folder Medical, Shelter with Shelter.
- **Add photos** (`AddPhotosFlow`): camera and chooser work while disconnected, tagging a resident holds, and the tag reads "Held until Google Drive is connected again" and never "Saved". **A photo with no resident (a place, or saved for later) stays unavailable**, with a sentence saying so (`photoStorageHoldingPhoto`, en and th): no holding type covers it, so it needs a migration, which this batch may not carry. Filed as `#hldrs` t3.
- **Upload Centre**: its resident-photo and shelter-photo types are offered while disconnected (only on a resident's page), going straight to the photo route as bills do; the types that need a staged copy (reports, blood work) are not offered, and the notice says a file is held.

## Settled: a resident with no Drive folder yet (shelter route)
The live route makes the folder and then calls `set_shelter_photo_folder`. When held, neither happens. The drain files as the service role: `fileResidentPhoto` calls `ensureResidentPhotosFolder` with the resident's null folder, creates it, and writes `drive_folder_id` itself. So nothing is lost and no folder is half-made.

## Nothing becomes visible that was not (deliverable 7)
Proved on dev 2026-12-20: a held Shelter photo filed with `approved_at` null (0346's insert trigger decides by owner type and folder, whoever inserts, service role included); a held Medical photo filed in Medical (approved on save, as always). The 0152 folder guards are row policies a service-role insert does not meet, so the guarantee is the route: each route only ever holds its own one folder, asked of the login first.

## Who sees that it is waiting (deliverable 8)
`record_files_waiting()` asks `photos.resident_medical` for Medical and `resident.record` otherwise; not widened. A login holding only the shelter-photo card sees the word "held" beside the photo (Add photos) or "held" in the Upload Centre result, at upload time, and nothing afterwards: the count on the Photos tab is for logins that can read the record.

## Not changed
Videos are refused while disconnected, as before. New blood test / procedure / job forms are `#hldrs` t2.
