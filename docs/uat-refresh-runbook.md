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
