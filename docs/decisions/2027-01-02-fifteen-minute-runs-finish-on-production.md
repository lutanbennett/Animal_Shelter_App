# The :15 and :45 runs finish on production since 0.65.0 (#stkjb t8 closed)

## The reading

Production, `status_alert_runs`, heartbeat rows (`trigger = 'cron'`, note starting `heartbeat:`) from 2027-01-01 00:00 UTC,
read only by the planner from the main checkout on 2027-01-02 (this worktree holds no production settings): 60 rows.

- 11 read `stages not yet reported`: every :15 and :45 from 11:15 to **16:15 UTC** on 1 January.
- The 0.65.0 Worker (version `e5215b7b`) showed at 100% in Cloudflare at **23:33 Thai time, 16:33 UTC**
  (`docs/releases/2027-01-01-0-65-0.md`).
- Every :15 and :45 from **16:45 UTC** to 01:45 UTC on 2 January (19 runs) finishes, at 41 to 44 of 50 (a floor). Label
  drafts now run on production (6 calls) and drive-links gets its 5 to 7.

So the cut-off sits exactly on the deploy, and the ceiling built on 2027-01-01
(`docs/decisions/2027-01-01-worker-run-ceiling-and-mail-count.md`) is what fixed it. The cause it was built against (the
run passing 50, so the finishing write was refused) fits: nothing else changed at 16:33, and no run since has stopped
part-way, which rules out the CPU-limit alternative for these ticks.

## "Record the real reason"

Also part of t8 and shipped in the same release: a failing job's note now carries its reason, for example on test
`storage-recount: 500 subrequest budget spent before the listing finished; nothing changed`.

## Not done here

No code changed: deliverables 2 and 3 of the brief (find where the run stops, fix it) did not arise. The storage count on
test still fails for lack of room; that is #stkjb t7/t12, not this.
