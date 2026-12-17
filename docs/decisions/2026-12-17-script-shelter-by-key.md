# Scripts resolve their shelter by key, and stop on an unknown one (#uatrf t14)

A UAT refresh copies production's shelters with production's ids, so a `SHELTER_ID` written before it named nothing, and
a shelter that does not exist reads as an empty one (1,133 of 1,133 bills rejected as `kindUnknown`).

- One step, `requireShelter(env, envName)` in `scripts/lib/shelter-env.mjs`, runs once after `loadEnv`. It reads the
  `shelters` table (Management API, or REST with the service key in CI), and writes the resolved id back into `env`, so
  `scriptShelterId` / `scriptShelterHeaders` and their callers are unchanged.
- The environment file may name the shelter by key: `SHELTER_KEY` for uat and production, `DEV_SHELTER_KEY` for test.
  `SHELTER_ID` / `DEV_SHELTER_ID` are still honoured.
- **When both are set the key wins**, and an ignored, differing id is noted on stderr. The id is what a refresh makes
  stale; the key survives it.
- An id or key the database does not hold ends the run (exit 2) naming it and the environment. It never falls back from
  a bad key to the id.
- Wired into every script that uses its shelter on uat or production: load-bills-inbox, load-bills, load-suppliers,
  load-visit-docs, upload-blood-work, delete-stale-suppliers, move-partner-friends, reset-uat-bills, check-public-views.
  The test-only scripts (dev-signin, the prove-* and check-* harnesses) read `DEV_SHELTER_ID` as before.
- `next dev` still sends `DEV_SHELTER_ID` itself; `DEV_SHELTER_KEY` is for scripts only.

## Line for the refresh runbook (#uatrf t6)

After a refresh nothing needs editing if `.env.deploy.uat` says `SHELTER_KEY=lanna`: scripts look the id up each run.
