# Holding more uploads: sized, and none of the rest is schema-free (#emhld t16, t8)

2026-12-18. No code. Read from main at 12f05c479.

## Step zero
Held today: the Bills inbox, the clinic visit's doctor's report and a maintenance receipt (record-only). Everything else that reads `photoStorage()` is still greyed. The gap is there.

## The finding
`held_files` can name a record only through `held_files_record_owner_known`, which allows `record_owner_type = 'clinic_visit'` and nothing else (0572, line 19). Every other uploader below therefore needs that check widened (a migration) and a drain branch to file the page where the live route does. The brief allows one migration in the batch and it belongs to `bphfl-payees`, so **nothing was built**.

| Uploader | Fits today's columns? | What it would take |
|---|---|---|
| Resident photo | No | New owner type `resident_photo`; drain must apply the photo approval rule. A held photo must not reach any public view before it is filed and approved |
| Profile photo | No | Same, plus the profile-photo effect, applied only at drain, only if still wanted |
| Medical-folder photo | No | New owner type; drain files to the Medical folder with that folder's card |
| Blood test | No | New owner type `blood_test`; the test row exists, so it is the same shape as the visit report; card check at take time |
| Procedure | No | As blood test, `procedure` |
| Maintenance photo | No | A photo of an existing job is a record page, new owner type `maintenance_job` (a receipt as a new card is already held) |
| Resident video, reel | No, and size | Drive resumable upload start/finish, not a file body in the request; see t8 |

All six non-video cases are one migration (widen the check to the list) plus one drain branch each. Recommended: one schema PR for the check and the drain's owner-type switch, then the uploaders one per stream.

## Videos (t8)
The code already limits a video to `MAX_VIDEO_BYTES` (500 MB, `src/lib/uploads/limits.ts`) and uploads straight to Drive in start/finish steps, so holding one means the platform's Drive keeps up to 500 MB per file. Options:
1. **Leave greyed** (recommended): reels and videos are not urgent, and a 500 MB hold is real platform storage.
2. Hold up to 50 MB (short phone clips), grey out larger with a message.
3. Hold up to the full 500 MB.
