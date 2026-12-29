# A scheduled job that has not run for two days says so (#stkjb t3)

A stage that stands aside records nothing, so a job skipped every time shows only as an old row or no row. The tile was
already amber for both, but read "has not reported a run yet" (like a fresh install) or "longer ago than it should".
`drive-links` stood aside from 18 to 28 December without anyone noticing.

- `writerProblem()` (`src/lib/status/scheduled-jobs.ts`) gives `overdue` after 48 hours without a recorded run.
- **No row is overdue at once.** There is no time to measure two days from without storing one, which needs a write
  from a tick already short of subrequests. The wording allows for a site set up in the last two days.
- **Amber, not red.** A warning was what was asked for, and red would mail admins and stay red for ever on an
  environment where a job is not deployed. So it still sends no mail.
- The pg_cron jobs are unchanged: nothing skips them for budget.
