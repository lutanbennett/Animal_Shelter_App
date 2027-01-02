# The monthly full storage count and link check run on the Pi (#stkjb t7)

Inside the Worker every cron run shares Cloudflare's free-plan limit of 50 subrequests. So the nightly storage recount
counts one shelter a tick and fails on a big Drive (test's Lanna copy, about 9,300 items: "subrequest budget spent before
the listing finished", #stkjb t12). And since t6 the nightly link check reads only Drive's change list. Once a month both
now run in full on the Pi, where `subrequestsLeft()` is Infinity and nothing cuts them short.

## Shape

- **`POST /api/storage/monthly`** (`src/app/api/storage/monthly/route.ts`, `src/lib/storage/monthly.ts`). Same bearer
  guard as the nightly routes. It answers **202** at once and does the work with `after()`. If a run is already going in
  that process it answers **409**, and where subrequests are metered (inside the Worker) it answers **503**, because there
  the full check would be cut short. The run counts every connected shelter (`recountEveryShelter`, due or not), then
  sets `drive_change_tokens.baseline_done` to false wherever it was true, and calls `runDriveLinkCheck()` over and over
  until no full pass is left (a change-list read or "nothing due" means every pass is done, because `dueShelter` puts full
  passes first).
- **The trigger** (`worker/monthly-check.mjs`, a stage in `scheduled`). It runs on one tick a night, 19:00 to 19:14 UTC
  (02:00 Bangkok). It reads `scheduled_writer_runs.last_ok_at` for `monthly-full-check` and, if no run has finished since
  the 1st of this month (UTC), sends one POST to `https://ORIGIN_HOST/api/storage/monthly` carrying the origin key. It
  costs two subrequests.
  - **First night after deploy:** there is no row yet, so it runs. That is the "once at the start".
  - **Pi down:** the fetch throws or gets a tunnel status, the heartbeat line says so, and the next night asks again.
  - **Run died part way:** nothing was recorded as ok, so the next night starts it again.
- **The record is the Pi's own outcome**, written with `record_scheduled_writer_run` as `monthly-full-check`. It is
  `failed` if any shelter's count failed, the link check threw, or the call cap was reached. System status watches it
  (`EXPECTED_WORKER_WRITERS`), with 35 days' grace (`MONTHLY_WORKER_WRITERS`) instead of the nightly 48 hours.

## The refused-account loop, found on dev

A shelter whose Google account cannot be used (`refuse()` in `run.ts`) keeps its token with the pass not done. So
`dueShelter` picks it again at once. On dev (no `DRIVE_CREDENTIALS_KEY`) the first version of the loop spun on one shelter
for minutes. The run now **sets a refused shelter aside**: it marks the pass done for the rest of the run. Afterwards, any
shelter whose pass was not done before the run goes back to not done, as the nightly check had left it. A shelter picked
again after being set aside stops the loop as a failure, so it cannot spin.

The nightly check has the same pattern: a refused shelter with a token is "due" on every tick. That costs one refusal a
tick and does not loop, so it is not changed here. **Found, for the planner to judge.**

## Proof on dev (2027-01-02)

A local `next dev` (unmetered, like the Pi). The POST answered 202 and a second POST answered 409. The link check finished
for the one shelter dev can reach: 362 asked, 51 dead, 23 calls, and a new `drive_link_checks` row. 20 shelters were
refused and set aside, and all of them were put back. The outcome was recorded as `failed`, correctly, because dev cannot
decrypt `d69f66f9`'s stored credentials to count it.

## Not done here

**The production proof.** t7 is done when the first full link check shows on production. That needs the release that
deploys the Worker and the Pi, and that release is Lutan's.
