# Test alerts: the status answer names its build, the migration check has a first step, test deploys from main

2026-12-19, stream `test-alerts` (#mgdft t2/t3/t4, #trxpy t3/t4).

- **#mgdft t4.** `GET /api/status/health` now carries `build: { sha, servedBy }` (the `BUILD_SHA` the bundle was made from, and
  `worker` / `pi` / `local` from `renderedBy()`), and every alert mail's footer says `Sent by build <sha> on the <machine>, for <env>`.
  Two honest answers that disagree can now be told apart by which build gave each. Neither is a secret.
- **#mgdft t2.** `ADVICE.migrations` in `src/lib/status/alerts.ts` replaces "no written first step". It splits the two cases the
  check cannot tell apart: unapplied files (database behind: `apply-migrations.mjs --env <env>`) and rows with no file (build behind:
  deploy that environment from main, or a renumbered file: `--drift`). It does not use `renumberedRows()` in the mail itself; that stays
  in `apply-migrations.mjs --drift`, because the mail's line is the check's own text and widening the facts is its own change.
- **#mgdft t3, decided.** Option (a), enforced rather than remembered: `scripts/deploy.mjs --env test` now refuses a branch other than
  `main` or a dirty tree (`scripts/lib/test-deploy-guard.mjs`), unless `--allow-branch` is given. Lanna's bills@/medical@ rules point
  at the test Worker, so a test deploy is live mail handling, and a build from a dirty tree cannot be reproduced from the repository.
  A branch put on test on purpose must be redeployed from main when its PR merges (the stream that deployed it owns that). Test is
  still not "GUARDED" in the UAT/production sense: it does not demand a pushed main or applied migrations. `deploy-pi.sh --ref` for the Pi
  clone is a separate path and is unchanged.
- **#trxpy t3, answered.** A fortnight of red went unread because the mail says red once and then nothing ("one mail when a check
  goes red"), and the page is looked at only when someone already suspects. Nothing says "still red". Cheapest honest fix is a line
  in the mail's technical row giving how long it has been red, which needs `fail_runs` carried into `MailLine`. Filed as a task
  (#trxpy t5) rather than built here, and NOT a second alerting path: the same mail, one more fact.
- **#trxpy t4** is carried out after this merges: deploy test from `origin/main`, read the trial-expiry row and the status build id back.
