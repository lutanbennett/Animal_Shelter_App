# Migration checksum built (#mdryr task 1)

Follows `2026-12-10-migration-sql-checksum-over-dry-run.md`; nothing in that decision changed.

- **0518** adds `schema_migrations.checksum text`, nullable. The runner records `sha256` of the file's SQL (CRLF folded to LF, so a Windows checkout and a Linux one agree) in the same transaction as the apply.
- **Rows applied before 0518 have a null checksum and a null is never "edited".** `--status` counts them and says how to record them. The alternative (backfill inside the migration) is impossible: SQL cannot see the files.
- **`--backfill-checksums`** stamps null rows from origin/main's copy of each file (this checkout's if not on main). It trusts the files as they are now, so an edit made *before* the backfill is blessed, not caught. That is stated in the flag's own comment. Run it once per environment after 0518 lands.
- **`--status` reports, it does not block.** An edited file prints under `EDITED AFTER APPLY` with what to do. Exit code unchanged.
- The runner works before 0518 is applied (it checks the column exists), and switches recording on after 0518 within the same run.
- Compared against origin/main's copy, not the working tree, so a feature branch's own files cannot hide an edit that reached main. A file not yet on main is compared from the checkout.
- **Not done, on purpose:** no CI job (the check needs a database credential, the reason option (a) was rejected). `--drift` is unchanged.
- Nothing in `src/` reads `schema_migrations` for this; `src/lib/migration-drift.ts` only reads filenames.
