# The migration runner gives git its file list on stdin

**2026-12-25, found while cutting `0.61.0`.** `apply-migrations.mjs --env production --dry-run` refused with *"differs from origin/main's copy"* for **all 638 files**, from a clean checkout level with `origin/main`. A single file hashed by hand matched.

**Cause, measured.** The guard passed every path to `git hash-object` as an argument. Windows allows 32,767 characters on a command line. 621 files (the last release) come to 32,380; 638 come to 33,290, and `spawnSync` answers `ENAMETOOLONG` without starting git. The runner did not look at that failure, so it compared every file with nothing.

**The guard failed closed**: it refused and touched no database. It would have refused every production and UAT dry run and apply from this PC from now on.

**Fix.** `scripts/lib/git-hashes.mjs` uses `git hash-object --stdin-paths`, which has no such limit. What is compared is unchanged. If git fails, or answers fewer hashes than files, the runner now says so and stops, instead of naming every file as changed.

`scripts/git-hashes.test.mjs` hashes a list longer than the limit. On Windows it fails against the old call. CI runs Linux, where the limit is far higher, so there it proves only that the hashes are right.
