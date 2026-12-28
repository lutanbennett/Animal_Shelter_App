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

**t12 is not ticked here.** It is ticked when the re-run on the real dump passes.

**Found, not fixed:** the README recipe for restoring into a real Supabase project never creates `rls_definer` either,
and its `--no-owner` would leave the security definer functions owned by `postgres`, which skips the per-shelter
policies. Read from the files, not run.
