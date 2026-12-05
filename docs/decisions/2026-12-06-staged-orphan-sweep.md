# Staged-upload sweep on the daily Worker tick: report first, trash second (#stgor)

**Step zero, confirmed.** `classifyStaged` was called only by `scripts/report-staged-orphans.mjs`; the Worker did not run it. Gap still there, so built.

**Where it runs.** A daily stage in `worker/index.mjs` `scheduled()` (`runStagedOrphanSweep`), calling the bearer-guarded route `/api/uploads/staged-sweep` in-process, the same shape as `report-photo-retention`. The rule is the shared `scripts/lib/staged-orphans.mjs` (`classifyStaged`, `MIN_AGE_DAYS`): one rule, two callers. It reports to `scheduled_writer_runs` like every other Worker writer (`staged-orphan-sweep`, in `EXPECTED_WORKER_WRITERS` and `DAILY_WORKER_WRITERS`).

**Report first.** By default it lists and removes nothing; the route's JSON (orphans with name, folder, age) goes to the Worker log. Removal happens only when the Worker's `STAGED_SWEEP_REMOVE` is `on`, and then only to **Drive's trash** (`trashFile`, restorable 30 days), never `deleteFile`. Referenced files (any `document_uploads` row, discarded included) and young files are never candidates; a file with no readable date counts as young.

**Age: 30 days, kept.** Dev data is too thin to measure a real gap: on 2026-12-06 the dev Drive held 13 staged files, all under a day old, one with a row. So the item's ~14 is unmeasured; the cost of waiting is a few files, the cost of removing early is someone's document.

**Cadence: once a day, 21:00 UTC tick (04:00 Thailand).** Nothing older than a month changes in fifteen minutes, and the sweep lists Drive (token + 2 + one per month folder + the database read). The stage stands aside if the subrequest meter cannot cover the fixed reads, lists oldest months first, and stops listing or trashing when the budget runs out, saying so in the result.

**Known limit.** A cron has no request scope, so it uses the environment's Drive (the shelter flagged `uses_environment_google`). A shelter with its own Drive credentials is not swept; that needs a per-shelter loop and is not built. The reference set is every shelter's `document_uploads`, which can only keep more files.

**No card, no screen, no migration.** Housekeeping like the rest of the scheduled work; the two service-role registries record the new sites.

**What a real cycle listed:** nothing could be: 0 orphans over 1 day old on dev (`report-staged-orphans.mjs --env test --days 1`). `#stgor` stays open, now waiting on time: once an orphan is 30 days old, read one report, then set `STAGED_SWEEP_REMOVE=on` (production's is Lutan's).
