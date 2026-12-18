# UAT refresh from the PC (#uatrf t9)
- **One copy module.** `scripts/uat-refresh.mjs` imports `runUatRefreshTick` from `worker/uat-refresh.mjs`; it was already importable (pure ESM, no Worker-only imports), so no refactor was needed. It loops the tick with a huge budget, so there is no second copy of the logic.
- **Progress row:** inserted as `source='script', state='running'` (both already allowed by 0538), so the cron never claims it and the console shows it. No migration.
- **Target rule** (`scripts/lib/uat-refresh-target.mjs`, tested): the UAT project comes only from `.env.deploy.uat`, must differ from production's, and no argument can name a target. Token: `UAT_REFRESH_ACCESS_TOKEN` in production's file, else UAT's `SUPABASE_ACCESS_TOKEN`.
- **Dry run** prints schema mismatches as warnings and still gives counts; `--apply` refuses on them, as the cron does.
- **Found 2026-12-18:** UAT's schema is behind the plan (`clinics_pre_0564` unlisted, `shelter_access_requests` absent on UAT), so a real run would refuse until UAT is deployed to the current release. For the planner to file.
