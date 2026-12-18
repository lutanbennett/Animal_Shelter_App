# UAT refresh blanks Drive file ids (#uatrf t4)

**Lutan, 2026-12-18: "Go with option b for t4".** Option (b) of three: (a) leave the ids, accept broken images; (b) blank them on the way in so a missing picture is honest; (c) copy the files (much larger).

- Production's Drive ids name files UAT's Drive does not hold. The copy now blanks them: `driveIds` per table in `worker/uat-refresh-plan.mjs`, applied by `prepareRows`, and `scrubRefusal` refuses a batch where one survived.
- Nullable columns become NULL. Columns that are NOT NULL (attachments, photos, memes, reels and similar) get `DRIVE_PLACEHOLDER` (`uat-file-not-copied`), an id that matches no file; those rows still show a missing image, not a different one. `driveNotNull` lists them and a test checks it against the migrations.
- Left alone on purpose: `shelters.drive_root_folder_id` (the shelter swap would blank UAT's own root folder: **found, not fixed**, a refresh still carries production's root id there), `drive_file_sizes.drive_file_id` (a key).
- A test (`scripts/check-uat-refresh-coverage.test.mjs`) fails when a later migration adds a Drive id column to a copied table and the plan does not list it.
- **t6 (resumable failed run) is NOT in this change:** it needs a migration (a SQL function to start a run that carries over the done tables), and this batch's migration slot is `emhld-drain`'s.
