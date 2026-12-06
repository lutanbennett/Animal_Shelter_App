# The drift guard states its evidence (#drfts)

**schema_migrations stores:** filename (text, primary key) and applied_at (timestamptz), per the DDL in scripts/apply-migrations.mjs. No hash, no body. Read from the script's own create statement; no database was touched.

**Before:** "looks like X under its old number ... nothing is missing."
**After:** "names no file, and exactly one applied file shares its name: X. Name match only; nobody compared the bodies", plus a step to confirm before --forget.

**Content check: impossible** for recorded rows (the applied SQL is not stored); comparing with the on-disk file would compare it with itself. Not built.

**Not built here (needs a migration slot):** add a body hash column recorded from now on, so future renumberings can be proved. Worth a backlog item, for the planner to file.

**0.54.0 reasoning:** a stale row whose name exists under no number (0482 on main is a different, applied file) cannot be a renumbering. Kept as words in the function's doc comment, not as code: the function only sees files on the list, and a separate case would add a state nothing reads. health.ts uses only migrationDrift, so the status page output is unchanged.
