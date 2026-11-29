# 2026-11-29 — The test cron did not die: it ran out of subrequests, and the heartbeat's write was the last casualty (#trcrn)

Stream `worker-cron-dies`. Worker code only; no migration, no `wrangler.jsonc` change.

## The symptom

From 11:30 UTC on 2026-11-29 every heartbeat row the test Worker wrote to `status_alert_runs` on dev kept reading
`heartbeat: fired (*/15 * * * *); stages not yet reported`. The last finished one was 11:15. Still true at 15:30 when
this stream began (step zero). The early stages kept recording themselves in `scheduled_writer_runs`; `label-drafts`
stopped at 12:45.

## Which of the two mechanisms: measured, not deduced

A stuck note means either the run never reached `finishHeartbeat`, or it reached it and the write failed
(`finishHeartbeat` swallows its own error and only logs). The item and a later reading from the backlog session both
assumed the first, a kill. **It was the second.**

Evidence: `npx wrangler tail lanna-animal-care-test --format json` across the 15:45 UTC tick. The event's `outcome` was
`ok` with no exceptions, and its logs were, in order:

```
status-alerts: */15 * * * * → 200 {...}
calendar-sweep: 200 {... "note":"Calendar token refresh failed (400): Token has been expired or revoked."}
translations: error: Too many subrequests by single Worker invocation. ...
writer-runs: label-drafts not recorded, Too many subrequests by single Worker invocation. ...
heartbeat: stages not recorded; Too many subrequests by single Worker invocation. ...
```

So the run completed. Every stage shares ONE invocation, and therefore one subrequest budget, which is **50 on the
Workers Free plan**. Once the earlier stages had spent it, every later `fetch` threw. Each stage caught its own throw,
so nothing crashed; the last write of all was the heartbeat's, and the only record of why was a log line.

Why `label-drafts` still recorded at 12:45: the budget runs out at a slightly different point each tick depending on
what the earlier stages had to do, so how far the run got varied.

## Why it started at 11:30: NOT ESTABLISHED

- `runTrialNotice` (PR #1943) is **ruled out as the trigger**: `worker/trial-notice.mjs` first reached `main` at
  13:50 UTC (`4dd2590eb`), two hours after the first failing tick. It adds subrequests to a run that was already over.
- `trial-proof`, a disposable shelter on dev, was **archived at 11:29:41 UTC**, 19 seconds before the first failing
  tick. A coincidence that close is worth recording, but no code path was found by which archiving a shelter adds
  subrequests, so it is a lead, not a cause.
- The dev Google Calendar token answers "expired or revoked" (the calendar-sweep note above). A failing refresh may
  cost more requests than a working one. Also a lead, not measured.
- No test deploy record for 11:30 was found.

The meter below exists so the next reading answers this from data instead of from timelines.

## What changed

1. **`worker/subrequests.mjs`: a meter.** It wraps the global `fetch` for one scheduled run and counts calls per stage.
   It is a floor (a library holding its own `fetch` reference is not seen), and says so in its output.
2. **The heartbeat now says what each stage spent**, e.g. `subrequests: heartbeat 1, status-alerts 9, … = 31 of 50
   (a floor)`. It also now carries the translations result, which was never reported anywhere before.
3. **Translations and label drafts stand aside, by name, when the budget is spent**, keeping back 3 subrequests for
   the label-drafts record and the heartbeat's own write. They show as `translations: skipped, subrequest budget
   spent (N of 50)` in the heartbeat and as a `failed` label-drafts run on System status. That is louder than today,
   not quieter: today they fail with only a log line.
4. **`finishHeartbeat` now logs a refused write** (a non-2xx from Supabase), which it used to ignore. It still cannot
   throw.

## Proved on test, 16:15 UTC

Deployed to test at 16:01 UTC (`97afd4eb`, branch commit `1b85bfcf2`). The 16:00 heartbeat, from the old code, read
`stages not yet reported`. The 16:15 one, read back from `status_alert_runs` on dev, read:

```
heartbeat: fired (*/15 * * * *); status-alerts: 200; calendar-sweep: 200; merch-supplier-emails: not due;
report-photo-retention: not due; trial-expiry: 200 none due; 0 trial(s) open; translations: skipped, subrequest
budget spent (48 of 50); label-drafts: failed, skipped: subrequest budget spent (48 of 50); subrequests: heartbeat 1,
status-alerts 20, calendar-sweep 25, merch 0, photo-retention 0, trial-expiry 2, translations 0, label-drafts 1 =
49 of 50 (a floor)
```

So the heartbeat reports its stages again, and **the budget goes to calendar-sweep (25) and status-alerts (20).**
Calendar-sweep is the larger, and its note says the dev Calendar token is "expired or revoked", which makes the lead
above the likeliest cause of the jump. It is still a lead: no reading from before 11:30 exists to compare with.

**Not fixed by this change:** translations and label drafts on test still do not run. They now say so in the heartbeat
and on System status instead of failing unseen. Making them run means cutting what calendar-sweep or status-alerts
spend, or moving those jobs to an invocation of their own. That is a follow-up, filed by the planner.

## What was deliberately NOT done

- **The limit was not raised.** On the free plan it cannot be configured, and the paid plan is ruled out (zero
  ongoing cost). Making the run fit is the fix; the meter says where to cut.
- **The earlier stages were not guarded the same way.** Status alerts and the calendar sweep run first and keep the
  budget they need. The stages at risk are the late ones, which are now guarded.
- **Production was not touched.** The same code runs there against a different database with different data, so it
  may or may not be over the budget. The production Worker deploy is Lutan's.
