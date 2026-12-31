# Drive scripts ask the database for a shelter's folder (#drtre t3)

`GOOGLE_DRIVE_ROOT_FOLDER_ID` is a Worker secret, so it is not changed (that would move where production writes).
Scripts instead choose the account and folder as the app does (`scripts/lib/shelter-drive.mjs`).

| Script | What it does | Now |
|---|---|---|
| `drive-tree-reading` | counts a tree | changed: `--shelter` required |
| `report-staged-orphans` | lists unclaimed uploads | changed: `--shelter` required |
| `bills-refile-by-bill-date` | moves bill photos | changed, and only that shelter's bills |
| `backfill-file-sizes` | records sizes | setting used only if the shelter uses the environment's account |
| `check-shelter-settings` | compares stored folder with the setting | a shelter with its own account is not compared |
| `populate-shelter-settings` | copies the setting into an empty column | only for a shelter on the environment's account |
| `drive-sharing`, `drive-move-existing`, `remove-platform-copies`, `measure-storage`, `pi/drive-mirror-shelters`, `lib/shelter-drive` | already the app's rule | unchanged |
| `check-drive-token`, `google-drive-verify` | test or set up one env file's account | keep the setting, reason in the file |
| `drive-copy-tree`, `drive-move-to-platform-account`, `drive-partition-tree` | copy the environment's own tree | keep, reason in the file |
| `drive-move-to-shelter-account` | database folder first, reads with the environment's account | unchanged |
| `reset-test-data` | empties the Test folder behind guards | keep, reason in the file |
