# 2026-12-14 — The UAT refresh cron called nothing (#uatrf t11)

**What happened.** `worker/index.mjs` imported `runUatRefreshTick` and `UAT_REFRESH_CRON` (t7, PR #2381) and used neither.
The first production press sat at *Waiting*. Worse than idle: `scheduled` never looked at which cron fired, so the
`7,22,37,52` trigger ran every 15-minute stage a second time, and the once-a-day stages gated on "first 15 minutes of the
hour" also matched the :07 tick (02:07, 20:07, 21:07 UTC). Whether a supplier email went twice was not checked.

**The refresh tick runs the copy and nothing else**, as `2026-12-14-uat-refresh-app.md` already specified.

- **Budget:** the tick keeps its default of 40 of the invocation's 50 subrequests. With nothing else running it could take
  47, but a failure path spends two more after the loop, and the margin is worth more than about two tables a tick.
- **No heartbeat row and no `reportStage`,** against the brief's suggestion. The alerts tile and the `calendar-cron` check
  read the newest `status_alert_runs` row from the cron, heartbeats included, so a heartbeat from this trigger would hide
  a dead 15-minute one. `reportStage` would also record `done, …` as a failed writer run under a job nothing reads. The
  run's own progress rows are the record; the line goes to the Worker log.

**Test:** `worker/scheduled-dispatch.test.mjs` calls `scheduled()` with each cron. It was run with the dispatch disabled
and failed. It needs `.open-next/worker.js` stood in (`scripts/test-support/resolve-hooks.mjs`).

**The stuck-Waiting hint** now says to check both the schedule and the key and ref, instead of naming the key alone.
