# 2026-11-30 — The cron's subrequest budget: the sweep cost grew with the shelters, and the two late stages were starved by position (#7dicq)

Stream `worker-subrequest-budget`. Follows `2026-11-29-worker-cron-dies.md` (#trcrn, PR #1945), whose meter made the
fault visible. No migration, no `wrangler.jsonc` change. `SUBREQUEST_LIMIT` (50) and `SUBREQUEST_RESERVE` (3) unchanged.

**The instruments:** `worker/subrequests.mjs` (the meter) and the heartbeat's stages line in `status_alert_runs.note`
(`subrequests: heartbeat 1, status-alerts 20, … = 49 of 50 (a floor)`). **The count is a floor** — a library holding its
own `fetch` reference is not seen, and bindings are not counted — so nothing below depends on it being exact.

## Before

The last finished dev heartbeat, 2026-11-30 00:15 UTC, read exactly as #1945 left it:
`… translations: skipped, subrequest budget spent (48 of 50); label-drafts: failed, skipped: subrequest budget spent
(48 of 50); subrequests: heartbeat 1, status-alerts 20, calendar-sweep 25, merch 0, photo-retention 0, trial-expiry 2,
translations 0, label-drafts 1 = 49 of 50 (a floor)`.

**From the 00:30 tick every heartbeat read `stages not yet reported` again** (13 ticks by 03:30). That is #1945's
original fault coming back: the run now overspends even the reserve, so the heartbeat's own finishing write has no
subrequest left. `scheduled_writer_runs` agrees: `calendar-sweep` last recorded at 00:15:44.

**Measured by `npx wrangler tail lanna-animal-care-test --format json` across the 03:45 UTC tick** (version `2cf38b50`,
the code before this change). The run's own error line:

```
scheduled: subrequests: heartbeat 1, status-alerts 21, calendar-sweep 57, merch 0, photo-retention 0, trial-expiry 2, translations 0, label-drafts 1 = 82 of 50 (a floor)
```

and the sweep's own answer: `{"configured":true,"synced":0,"failed":0,"remaining":0,"polled":{… "note":"Calendar token
refresh failed (400): Bad Request"}}`. **The sweep touched no visit at all, yet asked for 57 subrequests** (the meter
counts attempts, including the ones Cloudflare refused after the 50th). So the 57 are reads, not visit work, and not
token retries: the token cost one failed refresh, in the poll. Then `writer-runs: calendar-sweep not recorded`,
`trial-expiry not recorded`, `label-drafts not recorded` and `heartbeat: stages not recorded`, all `Too many
subrequests`.

## What calendar-sweep spends, and why

Read from the code the route runs (`src/app/api/calendar/sweep/route.ts`), per tick:

| Call | Subrequests |
|---|---|
| poll: list open shelters | 1 |
| poll: resolve EACH open shelter's calendar (`resolveShelterCalendar`: credentials row, then the shelter's key) | **2 × open shelters** |
| poll: the one configured calendar (sync state read, token refresh, events list, state upsert) | ~4 |
| sweep: stale + never-sent visit lists, closed shelters | 3 |
| sweep: resolve each shelter that has a pending visit | 2 × those shelters |
| sweep: per visit — token refresh (never cached when it FAILS), calendar call(s), the visit's write | 2–4 per visit |

**The cost grew with the number of shelters.** Seven open trial shelters were made on dev between 00:18 and 00:26 UTC
(`trial-1` … `trial-9`, from the trial-sandpit streams); the heartbeat stopped finishing from 00:30. Fifteen open
shelters cost the poll about 30 reads before it touched a calendar, almost all of them to learn that a shelter has no
calendar. A test deploy also went out at 00:23 UTC (another stream), so the timing has two candidates; the shelter count
is the one the code accounts for.

**The expired dev Google Calendar token: a minor cause, not the main one.** Only the fallback shelter has a calendar on
dev, so the dead token costs one failed refresh in the poll and one per pending visit of that shelter (one visit today).
It was nevertheless a real stage fault — a failed refresh is not cached, so N pending visits would make N failed
refreshes — and it is fixed below. (`calendar_sync_state.last_error` for that shelter at 03:30:
`Calendar token refresh failed (400): Bad Request`.)

## What changed

**1. The stage fault, fixed at the stage.**
- `withShelterCalendarsPreloaded()` (`src/lib/google/shelter-calendar-credentials.ts`) reads every shelter's credentials
  row and key in **two queries** for the duration of one sweep; `resolveShelterCalendar()` answers from that while it
  lasts. Cost no longer grows with the number of shelters. Outside a sweep every caller reads fresh, as before.
- `syncPendingVisits()` asks a calendar's token once per sweep: if the refresh fails, every remaining visit on that
  calendar gets the error written (as `syncRow` would) without another refresh.

**2. The starvation, made structurally impossible: the two contended groups alternate.** After `status-alerts` (still
first: it is the alarm) and the three small scheduled stages, what is left is contended by **the calendar sweep**, whose
cost grows with the data, and **translations + label drafts**, which are bounded by their own batch sizes. On each tick
one group goes first and the other gets what is left; on the next tick they swap (`sweepGoesFirst()` in
`worker/subrequests.mjs`, counted in steps of the cron's own interval). **So neither can be skipped on two consecutive
ticks** unless it cannot fit even going first, which is then reported as a real failure.
- **The sweep reads the same meter** (`src/lib/subrequest-budget.ts`; the meter is published under
  `Symbol.for("lanna.subrequests")` for the run). It stands aside if what is left cannot cover its fixed reads plus one
  visit, and stops before any visit the budget cannot cover, leaving the rest for the next sweep. The two constants are
  properties of the code (`ROW_MAX_SUBREQUESTS = 4`, the most `syncRow` can make; `SWEEP_FIXED_SUBREQUESTS = 7`), not of
  any stage's measured total, so a change in what `status-alerts` spends (`#sccs7`, same batch) moves nothing here.
- **What it costs the stages that now go later:** each group goes second every other tick. Translations and label drafts
  can lose every other tick (their daily ceiling halves, 192 → 96 rows, only while the budget is genuinely short); the
  sweep can lose every other tick or stop early (it is the retry net, and it was always "the rest wait for the next").

**3. The heartbeat stays honest, and says more.** It now carries `order: <group> first this tick (they alternate)`. A
group standing aside on its second-place tick reads `stood aside, subrequest budget spent (N of 50); goes first next
tick` and records **no** writer run (like `not due`: its turn is next tick, and a `failed` here would mail the admins
every other tick). Too little budget **even going first** reads `… even going first` and is recorded as `failed`.
A sweep that stopped early reads `calendar-sweep: 200, stopped for the subrequest budget, N visit(s) wait for the next
sweep`.

## Rejected

- **Raising the limit**: not configurable on the free plan; the paid plan breaks the zero-ongoing-cost rule.
- **Moving translations and label drafts permanently earlier**: starves the sweep instead whenever their batch is full.
- **A declared share per stage**: needs a per-stage figure, which rots as the data and `#sccs7` move the costs, and the
  count is a floor.
- **Skipping a stage that ran today**: translations and the sweep must run many times a day; it would only fit the
  once-a-day stages, which are not the contended ones.
- **Guarding the poll per shelter from inside `calendar-poll.ts`**: that file is `#sccs7`'s this batch. The preload
  makes the per-shelter cost two reads in total, which removes the need.

## Production

Not read and not deployed from this stream (the production Worker deploy is Lutan's; a worktree reads no production).
Production has fewer shelters, so its poll is cheaper, but its heartbeat has never been checked against the budget.
