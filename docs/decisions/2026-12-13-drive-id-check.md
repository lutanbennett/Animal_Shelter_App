# Asking Drive whether every stored id still resolves (#drvid)

`scripts/check-drive-ids.mjs` reads every Drive id column from the database (`*drive_file_id`, `*drive_folder_id`,
`shelters.drive_root_folder_id`, `lab_report_reads.file_drive_id`; found in `information_schema`, not typed as a list) and
asks Drive for each with the owning shelter's own stored account, chosen by the app's `decideCredentials` as
`drive-sharing.mjs` does. `platform_content` is asked with the platform's identity. It writes nothing. No existing script
asked this: `check-drive-leftovers.mjs` compares ids with a copy map, the others walk a tree or check one root.

## Three groups

- **resolves**: Drive returned the file, not trashed.
- **gone**: Drive said 404, or the file is in the bin. Only this makes the run exit 1.
- **could not ask**: no usable account (none connected, no `DRIVE_CREDENTIALS_KEY`, a refused token), a 401 or 403, a rate
  limit that outlasted five tries, or no answer.

"Could not ask" is separate because it is evidence of nothing. Counted as gone it would report a missing local key as a
destroyed tree; counted as fine it would report a clean run that never asked. A run with only these exits 0, as the task
asked, and its last line says it is not a clean result.

## Limits

- Drive answers 404 both for a deleted file and for one this account may not see. That is what the app gets too, so the
  record is dangling either way, but after a reconnect to another account "gone" means "not reachable by this shelter".
- A row with no shelter, or a shelter with no Drive account, cannot be asked.
- `--shelter` leaves out the platform's files.

## The production run

Not run from the worktree (no allow rule, ad-hoc production reads are refused). The planner runs, bare:

```
node scripts/check-drive-ids.mjs --env production
```

and records the result on `#drvid` (task t2). If `DRIVE_CREDENTIALS_KEY` or `BACKUP_GOOGLE_OAUTH_*` is not in
`.env.deploy.production`, those ids show as "could not ask".
