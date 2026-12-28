# The restore rehearsal makes `rls_definer` (#wsadd t12)

**2026-12-28.** The first restore of a dump fetched from R2 (production, `2026-12-27T2000Z`, 4.8 MB, run by the planner
in the main checkout with Lutan's key) **failed**, for one reason: `role "rls_definer" does not exist`, 166 errors.
Tables and rows came back whole (190 tables, 35,316 rows, every count matching the archive; views 72/72, functions
416/416, triggers 284/284). 869 of 1,035 policies were made and the privileges step stopped.

A dump holds no roles. `0375` creates `rls_definer`, and the rehearsal's stand-ins never included it, so every
rehearsal since `0375` would have failed this way. `PREP_SQL` now makes it with `0375`'s attributes, and
`scripts/restore-rehearsal.test.mjs` fails when a migration creates a role the rehearsal does not.

Also fixed: three setup steps were not awaited, so a failure in one crashed past the clean-up and left the throwaway
server running with its folder.

**The re-run passed, 2026-12-28**, on `main` at `9ff466233`, run by the planner from the main checkout with Lutan's key.
`lannacare-production-2026-12-27T2000Z.dump.age`, 4,800,254 bytes, fetched from R2 with `fetch-backup.mjs`, decrypted in
memory (4.58 MB).

| Check | Result |
|---|---|
| pg_restore errors | 2, both known and harmless |
| Tables and rows | 190 tables, 35,316 rows, every count matching the archive |
| Views / functions | 72/72, 416/416 |
| Policies / triggers | 1035/1035, 284/284 |
| `private` schema | present |
| `schema_migrations` | 642 applied, newest 0641 (the dump predates 0.62.0) |
| Privileges | all 2,153 statements back, none extra |

The throwaway server was stopped and deleted, and the dump deleted. This is **t12**, and it unblocks t9.
**Not proved:** that a Supabase project comes back.

**Found, not fixed:** the README recipe for restoring into a real Supabase project never creates `rls_definer` either,
and its `--no-owner` would leave the security definer functions owned by `postgres`, which skips the per-shelter
policies. Read from the files, not run.
