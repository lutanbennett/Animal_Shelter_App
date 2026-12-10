# Migration SQL checks: structural lint now, checksum next, no dry-run in CI (#mdryr)

**Context.** `0512` shipped `$;` for `$$;`, was applied to dev before the typo, and `schema_migrations` records a filename, not contents, so dev reported "no drift" over a file that could not parse; the 0.55.2 release was held.

**Done.** `scripts/check-migration-sql.mjs` (blocking CI job `migration-sql`) tokenises every migration: dollar quotes, strings, quoted identifiers, block comments. Proven red on the pre-fix `0512`, green on all 516 files. It does not catch anything Postgres must resolve (names, types, grants).

**Option (a), dry-run in CI: rejected.** It needs a dev credential in a public repository's CI (#1573). A scheduled run does not avoid that: the secret still lives in a workflow.

**Option (c), checksum: recommended, not yet built.** Record a hash of each file in `schema_migrations` when `apply-migrations.mjs` applies it, and have `--status` (run locally, where credentials already exist) report any applied file whose current hash differs. That is exactly the 0512 shape (edit after apply) and needs no CI secret. Applied files are already "never edited", so a mismatch is always a finding. Needs a schema change (a `checksum` column, backfilled once), so it is its own small schema PR.
