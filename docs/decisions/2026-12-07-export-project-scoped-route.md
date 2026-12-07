# The shelter export reads through a one-project connection (#xptok)

Lutan chose this on 2026-12-07 over putting the Management API token on the Pi: that token reaches every Supabase project on the account.

- **Direct when `SUPABASE_DB_URL` is set, otherwise the Management API.** `psql`, as `backup.mjs` shells out to `pg_dump`; no new package.
  Each read is wrapped in `json_agg`, so both routes hand the script parsed rows; the session is set to UTC so timestamps are written alike.
- **The connection string must name the project the environment points at.** Environment files are layered, so a stray string would
  otherwise export one environment's rows under another's name. The refusal does not repeat the string.
- **A set `SUPABASE_DB_URL` does not fall back to the API if it fails.** One route, chosen up front and printed.
- **Found on the way, fixed here: the export refused every database holding platform translations.** `0476` lets a `translations` row
  have no shelter when it is `platform_content`; the null-row refusal had not been told. Only those rows are excused (UAT held 330).
- **#xstat:** `exitWith()` does not stop a script, so the job's early finishes fell through. `--plan` with a request pending ran on into
  the claim. The job now runs inside `runMain` and returns. `drive-mirror.mjs` guards with `else`; `check-assets.mjs` falls through
  harmlessly (the exit code stays 1). Neither was changed.

## Proof, and what is not proved

On UAT, 2026-12-07, one shelter, 7,397 rows, `--readable`, both routes: SQL identical (5,425,118 bytes) and none of the 68 zip entries
differed, after removing the run time and the random quoting tag, which differ between any two runs. **Not proved until the Pi has this
code:** a console request completing there.
