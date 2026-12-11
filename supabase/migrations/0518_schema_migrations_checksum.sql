-- consumer: scripts/apply-migrations.mjs
-- #mdryr task 1: record a hash of each migration file's SQL beside its name, so `apply-migrations --status`
-- can flag an applied file that was edited afterwards (the 0512 shape). Design: docs/decisions/2026-12-10-migration-sql-checksum-over-dry-run.md.
-- NULL means "applied before checksums existed": it is NOT a mismatch, and --status reports those rows as a count.
-- Additive and re-runnable. No grants: the table already has RLS on and no policies, and nothing in the app reads it.
alter table schema_migrations add column if not exists checksum text;
