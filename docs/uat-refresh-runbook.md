# Refreshing UAT from production: the runbook

(#uatrf; the press is Platform console → Refresh UAT from production, `/platform/uat-refresh`. Product administrators only, second sign-in step required.)

## The one press
1. Sign in to **production's** platform console and finish the second step.
2. Open *Refresh UAT from production* and press **Start a refresh**. Confirm.
3. Leave it. The production Worker's cron copies a few tables every 15 minutes; a full copy takes an hour or more. The page shows tables done of total.
4. It ends **Done** (UAT now mirrors production, emails and phones scrubbed) or **Failed**.

## How often (proposal; Lutan decides)
Before a UAT test round that needs realistic data, and no more often than weekly. Each refresh replaces UAT's records, so anything entered on UAT for testing is lost.

## If it fails
1. Read the red error on the latest run; the table list shows which table failed.
2. Fix the cause (usually UAT on an older release than production: deploy UAT first; or the UAT key/ref missing).
3. Press **Continue the failed refresh**. It starts a new run that keeps every table the failed run finished and copies the rest. The table that failed starts again from its first page (its UAT copy is deleted and rewritten in one transaction, so repeating it is safe).
4. If Continue is not offered, the latest run did not fail. A queued run that never moves: Stop it, then Start.
5. **Start** always copies everything again; use it when you want a clean full copy.

## UAT's Drive files
Production's Drive ids are blanked as they are copied in (#2484), so UAT never points at production's Drive. **UAT's own Drive files may be emptied only after a refresh containing that change has completed** (check the latest run is Done and was started after #2484 merged). Emptying earlier could delete files production's records still reference.

## The PC script (#uatrf t9): when speed matters
For re-running a test several times in a row, without waiting hours between cron ticks. It calls the same copy module as the cron (`worker/uat-refresh.mjs`), so the order, scrub, refusal on a missed scrub, `shelter_hosts` remap and Drive-id blanking are identical. Run it from the **main checkout** (the `.env.deploy.*` files live there):
1. `node scripts/uat-refresh.mjs --dry-run` first: counts per table (production rows, then UAT's rows now), writes nothing. Warnings it prints are what a real run would refuse on (UAT's schema older than production's: deploy UAT first).
2. `node scripts/uat-refresh.mjs --apply` copies everything in one go and records a run (source `script`) in the same progress table, so the console shows it. It refuses while the console or cron has a live run.
3. There is no way to name a target: the script reads UAT's project from `.env.deploy.uat` and refuses if that is production's.

Allow rules for your user settings (exact match, so run them bare, no `cd` and no pipes):
```
Bash(node scripts/uat-refresh.mjs --dry-run)
Bash(node scripts/uat-refresh.mjs --apply)
```
