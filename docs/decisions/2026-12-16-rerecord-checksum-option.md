# Re-recording an applied migration's checksum (`#vmail` t6)

`apply-migrations.mjs --rerecord-checksum <file>` overwrites the checksum of ONE applied file with that of
its current SQL (origin/main's copy, else this checkout's: the same source `--status` compares against),
printing old and new. It runs no SQL from the file.

**Why:** dev's `0544_bills_by_email.sql` was applied, renumbered from 0543, edited to add a policy and
re-applied, so `--status` reported `EDITED AFTER APPLY` although the schema was right.

**Dev only.** It refuses `--env production` and `--env uat`, as `--forget` does. It silences the one warning
that says a file was edited after apply, and no reason was found to need it elsewhere: production and UAT
both read as matching on 2026-12-16 (the release manager's measurement, recorded in `#vmail` t6). If one of
them ever needs it, that is a new decision.

It also refuses a file not recorded as applied, a file that does not exist, a failed `git fetch`, and any
other mode flag. Use it only after confirming the database already holds what the edit added: the tool
cannot check that. It is not a way round "applied files are never edited".

**Run 2026-12-16 on dev:** `ea65c8ee…` to `50f55e71…`; `--status` then read "every applied file with a
recorded checksum still matches".
