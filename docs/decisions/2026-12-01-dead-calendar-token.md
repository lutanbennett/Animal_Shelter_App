# A calendar sign-in that stops working is now named and mailed (#9mln7)

**Date:** 2026-12-01 · **Stream:** `dead-calendar-token` · **Schema:** `0459` (PR #1974) · **Item:** `#9mln7`

## This was a blind spot, not an outage

The planner read production on 2026-12-01, from the main checkout, before this stream started:

- `node scripts/check-production.mjs calendar-cron` printed two anonymous poll rows:
  - `last run 2026-12-01T05:45:19Z, last ok 2026-12-01T05:45:19Z, token held, error: (none)`
  - `last run 2026-11-23T06:15:14Z, last ok 2026-11-19T09:45:12Z, token held, error: Calendar token refresh failed (400): Token has been expired or revoked.`

  and its verdict read *"healthy: trigger firing and the app is writing real runs"*.
- `calendar-recent`: *"No visit lost its event in the last 14 days."*
- `calendar-pending`: *"No vet visit is waiting: the tile should say every visit is in the calendar."*

So no shelter has visibly lost anything, and nothing is queued. The fault is that a dead sign-in could sit under "healthy" for twelve
days with nobody told.

## What a poll row is, and what identifies it

`calendar_sync_state` (0232) holds one row per Google calendar the poll has ever visited: its `events.list` sync cursor (`sync_token`,
which is what "token held" meant: **the cursor, not the Google sign-in**, so it read "held" on the dead row too), `last_run_at`,
`last_ok_at`, `last_error`. `shelter_id` was added by 0396. The key is `calendar_id`.

The poll (`src/lib/clinics/calendar-poll.ts`) visits every open shelter whose calendar resolves as configured, and writes
`last_run_at` on **every** visit, success or failure. **So a row whose `last_run_at` stopped moving is no longer being visited.** It
would sync: moves and deletions of vet-visit events made in that Google calendar, back into the app, and new events offered for import.

A row is now identified by:

- **the shelter's key** (`shelters.key`);
- **`#` plus the first 8 characters of `md5(calendar_id)`**: a calendar id can be a person's address, and the check's contract is
  ids, dates and status only, no names. The hash is stable, so two runs can be compared;
- **when the row was made** (`created_at`);
- **whether it is the shelter's connected calendar**: `this` (it matches `shelter_calendar_credentials.calendar_id`), `other` (the
  shelter is connected to a different calendar now, so this is a leftover cursor), or `none` (no connection row: the fallback shelter
  on the environment's calendar, which the database cannot see, or a shelter that never connected).

Each row is then judged on its own: **LIVE**, **FAILING every run**, **STOPPED** (not visited for 45 minutes and nothing explains
it), or **NOT POLLED (left behind)** (its shelter now uses another calendar, another row of the same shelter is being polled, the
shelter is closed, or the connection is marked dead). A `poll verdict` line follows, and the check exits red on any failing or
stopped row. The logic is `scripts/lib/calendar-poll-rows.mjs`, tested in `scripts/calendar-poll-rows.test.mjs`.

**What the code predicts about the production row, and why it is only a prediction:** a row that stopped running on 23 November is
not being visited, and another row of what is probably the same shelter is live, so the new check will most likely call it *left
behind* (a calendar change around 23 November, the week the per-shelter calendar connection shipped). That is reasoning, not a
reading. **The planner takes the reading**, bare from the main checkout: `node scripts/check-production.mjs calendar-cron`. A worktree
cannot read production, and must not copy a production env file in to try.

**What the dev database showed on 2026-12-01 with the new check** (`--env test`, the dev project): three rows, all for `lanna`, none
with a connection row. One, `#4de261f5`, is **failing every run** with `Calendar token refresh failed (400): Bad Request`, last ok
2026-11-19T09:45:44Z, while the old verdict said healthy. The other two are left behind. So the same blind spot was live on test, on
the environment's calendar, from the same morning as production's.

## The alert: built, and why it has this shape

**Compared with Drive.** `#pjmal` (`src/lib/google/shelter-drive-tokens.ts`) probes every connected shelter's Drive token on the
status-alert cron, records `token_status` / `last_error`, and mails that shelter's admins once when it dies (`dead_alerted_at`) and
once when it recovers. **The calendar path had no equivalent.** `shelter_calendar_credentials` (0409) has the same columns, but
nothing has ever written `token_status` or `dead_alerted_at` for a calendar. That absence was the finding.

**What was built:** `src/lib/clinics/calendar-dead-alert.ts` and `calendar-dead-words.ts`, called from the poll's own write path.

- **No new Google call.** The poll already learns on every run whether its sign-in refreshes, so it reports what it found. A separate
  probe like Drive's would cost a subrequest per shelter on every tick, and the cron's budget is already tight (`#7dicq`: 41 of 50 on
  test today).
- **Dead means refused**: `Calendar token refresh failed (400|401)`. A 5xx, timeout or network failure mails nobody; the next run
  answers again.
- **Once, and once again on recovery**, stamped on the poll's own row: `calendar_sync_state.dead_alerted_at` (0459). **Not on
  `shelter_calendar_credentials.dead_alerted_at`**, because the environment calendar has no credentials row, and that is exactly the
  one that was dead on test. Only a mail that reached someone sets or clears the stamp, so a run that could not mail tries again.
- **Who is told:** a shelter connected from Settings mails its admins (the `roles.is_admin` flag via `adminEmailsOf`, never a role
  name). The environment calendar is a deploy setting nobody can fix from Settings, so it mails the product administrators.
- **#rcwrg.** A connected shelter's mail names the Google account it was connected with (`calendar_account_email`) and says to use
  that one and no other. With no account on record it says to check which account first. The environment mail sends nobody to
  Settings; it names `GOOGLE_CALENDAR_REFRESH_TOKEN` as the thing to replace.
- **Budget.** If the cron has fewer than 10 subrequests left, the mail waits for the next tick (stamp unset), rather than eat the
  reserve the cron's other stages need.
- **The working path is unchanged.** Nothing here stops or skips a poll, and `token_status` is not written: marking a calendar dead
  would make `decideCalendar` stop polling it, which is a behaviour change this item did not ask for.

## Check, status page, or both (deliverable 7)

**The check, plus mail. The status page was not changed.** The System status Calendar tile (`health-tiles.tsx`, `checkCalendar`)
already asks Google live for the acting shelter's **current** calendar, so a current connection whose sign-in is dead already shows
red there with Google's error. What the tile cannot show is a row it does not look at (a leftover calendar) and anything at all to
someone who is not looking at the page, which is what the mail is for. **What the page would still miss:** a dead row that is no
longer the shelter's calendar. That is by design, because such a row affects nothing the shelter does; the check names it.
`src/lib/status/health.ts` was not touched (the sibling `backup-tile-truth` owns that file this batch).

## Not done here

- **Naming the dead production row**: the planner's reading, above.
- **Any reconnect**: Lutan's, with the account named. Never a stream's.
- **The alert reaches production only after `0459` is applied there and the Worker is deployed**, which is his.
