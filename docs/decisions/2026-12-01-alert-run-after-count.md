# The alert run's after-count read off a real test tick; the name helper keeps its fallback behind a reviewed caller list

2026-12-01, stream `alert-run-after-count`. Items: `#gbfki`, `#g5z6q`. Follows
`2026-12-01-alert-run-names-and-budget.md` (PR #1962), which did the measuring half of both and left two gaps:
the after-count was reasoned, and no cancelled-visit notice was driven.

## 1. Before and after, on the same environment (#gbfki)

**The "before" was still obtainable, and on test itself, so the pair is NOT cross-environment.** The test Worker had
last been deployed at 2026-11-30T14:56Z (`wrangler deployments list --env test`, v0.51.0), and #1962 merged at
2026-12-01T01:35Z. So the test Worker's ticks before this stream's deploy ran the pre-#1962 code. No old commit had to
be deployed and nothing needed restoring.

Both readings: `node scripts/check-production.mjs calendar-cron --env test` (read-only), database
`qxkmhwybjggxvsfxsxbd` (dev, which test uses), **one Drive-connected shelter** (Test Shelter 2) on both sides. The
counts are a **floor**: `worker/subrequests.mjs` cannot see a library holding its own `fetch`.

**Before** (pre-#1962 Worker), the tick at 2026-12-01T06:15:38Z, as printed:

```
subrequests: heartbeat 1, status-alerts 21, merch 0, photo-retention 0, trial-expiry 2, translations 4, label-drafts 1, calendar-sweep 13 = 42 of 50 (a floor)
```

The tick at 2026-12-01T06:45:38Z, the last before the deploy (~06:47Z), printed the identical line.

**After** (this branch, `main` plus #1962, deployed to test by this stream):

The tick at 2026-12-01T07:00:40Z, the first after the deploy (~06:47Z, version `fff54f5b`, built from `dc94cb269`), as printed:

```
subrequests: heartbeat 1, status-alerts 20, merch 0, photo-retention 0, trial-expiry 2, calendar-sweep 13, translations 4, label-drafts 1 = 41 of 50 (a floor)
```

**`status-alerts` 21 → 20, with one Drive-connected shelter: one fewer per connected shelter, as #1962 reasoned (3 → 2).** Every other stage is unchanged. Three ticks is a small sample; a tick that mails adds reads (#1962 saw 32 once), and none of these mailed. The test Worker now runs this branch, i.e. `main` at the time plus a test file; the sibling streams see the same Worker.

## 2. "With a second shelter connected": not done, and why

The cost scales per **Drive-connected** shelter, so the item's proof asks for a tick with a second one connected. Dev
has exactly one (`shelter_drive_credentials`: Test Shelter 2). A second connection is a Google OAuth grant made by
pressing *Connect Drive* on a second shelter while signed in to a Google account that owns a Drive folder for it.
That is a Google account action, and the account is Lutan's; it was **not faked** and **no credential was asked
for**. What the one-shelter pair does show is the per-shelter step itself, since with one connected shelter the
whole difference between before and after is that one shelter's saved `shelters` read.

So `#gbfki` is **left open** on that clause alone.

## 3. The cancelled-visit notice (#g5z6q): composed from the real code, not driven

**A real Google Calendar cancellation cannot be driven on dev for a non-fallback shelter.** The poll needs a shelter
with a live calendar connection; of dev's three poll rows, the only one still running has failed every run since
2026-11-19 (`Calendar token refresh failed (400): Bad Request`); the other two last ran on 2026-10-22 and
2026-11-22. Which shelters those rows belong to was not established. That is the separately
filed dead-token matter, not this stream's.

**What was done instead:** a throwaway script (deleted, not committed) read Test Shelter 2's row from dev with the
same select `shelterNamesOf(id)` makes, then composed the notice with the very functions `tellAdmins` calls
(`cancelledVisitLine`, `calendarNoticeFooter`, `shelterSenderName`). The request/fallback shelter in `.env.local` is
Lanna. Output, unedited:

```
fallback (request) shelter: lanna {"displayName":"Lanna Care for Animals","shortName":"Lanna Care"} default: {"displayName":"Lanna Care for Animals","shortName":"Lanna Care"}
shelter: test-shelter-2 d69f66f9-0cc0-4d2b-a3b2-f80fdca7ff57
From: Test Shelter 2 status (via CooperJaidee)
Subject: [DEV] Vet visit cancelled in the calendar: City Vet - Rex on 2026-12-02
City Vet - Rex on 2026-12-02 was cancelled in your calendar; it is cancelled in Test Shelter 2 too.
It is a change made in the shelter calendar, picked up by the dev Test Shelter 2 system (http://localhost:3001). If this was a mistake, open the visit and set it back to scheduled.
```

**What this does not prove:** that `pollShelterCalendar` reaches `tellAdmins` with Test Shelter 2's id on a real
cancellation. That wiring is asserted by source (`cron-names-own-shelter.test.mjs`: `tellAdmins` passes the names it
read) and #1962 drove the same `send()` on the cron route with a Test Shelter 2 request, but **no cancellation was
pressed**. So `#g5z6q` is **left open** on its done-when's "proved on dev" clause.

## 4. Every cron-reached caller, with its verdict

Cron routes (`worker/index.mjs`, called in-process through `openNext.fetch`): `/api/status/alerts`,
`/api/calendar/sweep`, `/api/merch/supplier-emails`, `/api/animal-reports/photo-retention`.

| Call site | Shelter in hand? | Verdict |
|---|---|---|
| `src/lib/clinics/calendar-poll.ts:90` `tellAdmins` | yes, `shelterNamesOf(shelterId)` | correct |
| `src/lib/merch/supplier-email.ts:177` | yes, `shelterNamesOf(sup.shelter_id)`; default names only when the supplier has no shelter | correct |
| `src/lib/status/alerts.ts:573` `runStatusAlerts` shelter audience | yes, `shelterNamesOf(audience.shelterId)` | correct |
| `src/lib/status/alerts.ts:638` `sendTestAlert` / `processTestRequests` | yes, `shelterNamesOf(shelterId)` | correct |
| `src/lib/status/alerts.ts:269` `send()` fallback `shelterNames()` | no, by design: reached only by a caller passing no names (the platform audience, about no one shelter) | correct, guarded by test |
| `src/lib/google/shelter-drive-tokens.ts` (two mails) | yes, names from the shelter row embedded in the credentials read | correct |
| `src/lib/google/drive-errors.ts:22` `getT()` | no: `getT()` fills wording from `shelterNames()`. Reached on a cron path only if a Drive call there fails and its message is shown; the retention job's `listReportPhotos`/`removeReportPhotos` do not use it | not cron-reached today; would guess if one ever did. Recorded, not changed |

No other file calls `shelterNames()` (`grep`, and now the test below).

## 5. Refuse or fall back: the helper keeps its fallback, and every caller is on a reviewed list

**Priced both.**

- **Refuse** (throw, or return nothing, when there is no request shelter): the stronger guarantee, but
  `shelterNames()` is called from the root layout's metadata and body, `AppHeader`, `get-t.ts` (so every page's
  wording) and a manual PDF route. A request with no shelter (an unknown host, the build's prerender, which has no
  request scope at all) would then crash the root layout instead of showing the fallback name. That is a
  whole-site outage risk to remove a fault that today has no remaining live caller.
- **Fall back, every caller fixed**: what #1962 left, but with nothing to stop the next cron caller.

**Chosen: fall back, plus a guard that makes every caller carry a verdict.** `cron-names-own-shelter.test.mjs` now
scans `src/` and `worker/` for every call of `shelterNames()` and fails on any file not on a reviewed list, each entry
with a one-word reason. A new caller, above all one a cron route reaches, fails the test until someone has decided it
has a request in hand, or uses `shelterNamesOf(id)`. It cannot see `getT()`'s indirect use (section 4); that one is
named here instead.

## 6. What remains unproven

- `#gbfki`: a tick with **two** Drive-connected shelters (needs Lutan's Google grant on a second shelter).
  **Still open, and still genuinely his** — unchanged by the correction below.
- `#g5z6q`: a **real** cancellation driven through the poll for a non-fallback shelter (needs a working calendar
  connection on that shelter).
  **SUPERSEDED 2026-12-01 by `2026-12-01-cancelled-visit-notice-driven.md` (stream `calendar-cancel-proof`): DONE,
  and the parenthesis above was wrong.** The cancellation was driven through the real `pollShelterCalendar` for
  `test-shelter-2` on dev; the notice named Test Shelter 2 throughout; and a negative control — line 92 put back to
  `shelterNames()` — made the three naming checks fail, so the harness can fail. **No working calendar connection
  was needed.** The item asks which shelter the message *names*, which is read from the database after the event has
  been applied, so stubbing Google's two endpoints leaves the whole of the app's own path real. **That untested
  inference is what tagged the item `waiting:lutan`**, where it sat until someone tried it. Before writing a line
  like this one, say which part of the question actually lives at the third party.
- Production still runs pre-#1962 code; its 15 is not part of either pair (one connected shelter, different shelter
  count, and the production deploy is Lutan's).
