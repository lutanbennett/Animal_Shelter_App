# A new worktree gets the dev database key, and only the key (`#sblog` t6)

Test moved to the UAT organisation on 2026-12-28, so dev is reached with the `SUPABASE_ACCESS_TOKEN` in
`.env.deploy.test`. `worktree.mjs new` now writes a `.env.deploy.test` into the new folder holding **that line
only** (`scripts/lib/worktree-env.mjs`). The main checkout's file also holds deploy, mail and model secrets that
no stream needs, the same narrowing as `2026-11-11-worktree-env-narrowing.md`. A stream that deploys test still
runs from a checkout with the whole file.

A main checkout without the key does not stop `new`; it prints that dev scripts will be refused. A worktree
that needs no database still works.

`.env.local` still carries its own `SUPABASE_ACCESS_TOKEN` (production's) and `new` still requires it: the dev
file beats it for test runs (`ACCOUNT_KEYS`). Existing worktrees are not touched.

## Scripts that read the token from the shell: none

Every script under `scripts/` that uses the token gets it from `loadEnv()`, or is a library handed that result.
Nothing was changed. The workflows in `.github/workflows/` take it from repository secrets, which is separate.
