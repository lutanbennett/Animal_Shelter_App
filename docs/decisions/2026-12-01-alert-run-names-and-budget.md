# Status alerts name their shelter on the cron; the alert run's budget scales per Drive-connected shelter

2026-12-01, stream `alert-run-shelter-and-budget`. Items: `#g5z6q` (remainder), `#gbfki`.

## 1. `send()` takes the shelter's names (#g5z6q)

`src/lib/status/alerts.ts` `send()` built its From display name and its subject's fallback host from
`shelterNames()`, which reads the request's shelter. The Worker cron sends no shelter header, so on the cron it
answered with the fallback shelter's names. It now takes an optional `names` argument (the `ShelterNames` that
`shelterNamesOf(id)` returns). It is the same pattern as #1956, not a third one, and **the fallback stays**: a caller that
passes nothing still gets the request's names. Those callers are the platform mail (about no one shelter) and
request-reached callers.

Callers that now pass names:

| Caller | Reached from | Names from |
|---|---|---|
| `runStatusAlerts` (shelter audience) | cron `/api/status/alerts`, and the manual run | `shelterNamesOf(audience.shelterId)`, one read per shelter audience, **only on a tick that mails** |
| `runStatusAlerts` (platform audience) | same | none: the request's names, on purpose (a platform mail is about no one shelter) |
| `sendTestAlert` | a press (request), and `processTestRequests` on the cron | `shelterNamesOf(shelterId)`, only when there is someone to mail |
| `calendar-poll.ts` `tellAdmins` | cron `/api/calendar/sweep` | the `shelterNamesOf` it already read for the wording (#1956), **free** |
| `shelter-drive-tokens.ts` (both mails) | cron `/api/status/alerts` | the shelter row now embedded in the credentials read (below), **free** |

The source-guard test `src/lib/clinics/cron-names-own-shelter.test.mjs` now asserts all of this, including that
`alerts.ts` calls the bare helper exactly once, as `send()`'s fallback.

### Sweep: every cron-reached reader of the request's shelter

The Worker's in-process cron routes are `/api/status/alerts`, `/api/calendar/sweep`, `/api/merch/supplier-emails` and
`/api/animal-reports/photo-retention` (`worker/index.mjs`). Verdict per call site reached from them:

- `alerts.ts` `send()`: **was wrong, fixed here.**
- `alerts.ts` `runShelterId()`: reads `actingShelterId()` and falls back to the fallback shelter **on purpose**. On
  the cron the Drive check reads the environment's credentials, which are the fallback shelter's (its own comment).
  Correct.
- `calendar-poll.ts`, `merch/supplier-email.ts`: fixed by #1956. Correct.
- `animal-reports/photo-store.ts` (`storeReportPhoto`, `readReportPhoto`): request-reached only. The retention
  job uses `listReportPhotos`/`removeReportPhotos`, which read no shelter. Correct.
- `clinics/calendar-sync.ts` `syncVisitToCalendar`, `clinics/calendar-import.ts`, `google/shelter-drive-credentials.ts`
  `resolveDriveCredentials`, `status/usage.ts`: request-reached. The cron sweep uses `syncPendingVisits` inside
  `withShelterCalendarsPreloaded`, not these. They return "no shelter" on the cron rather than guessing. Correct.
- Everything else in the grep (`src/app/**`, `i18n/get-t.ts`, `menu/`, `auth/`, `home/`, `adopter/`, `merch/checkout.ts`,
  `facility-map/`, `archive/`) is reached from a page or action. Correct.

#1956's claim, that every remaining call site is request-reached and correct, **holds** once `send()` is fixed.

### The proof, driven

The cancelled-visit path itself **could not be driven** from this worktree. It needs a real Google Calendar
cancellation on a shelter with a connected calendar. The Drive-token mail, the other per-shelter cron mail, also could
not be driven: the dev `.env.local` has no `DRIVE_CREDENTIALS_KEY`, so the probe answered `unknown` and mailed no one.
The row it was armed on was put back.

**What was driven** is the cron route `POST /api/status/alerts`, on `next dev` port 3001, whose request shelter is
**Lanna** (`DEV_SHELTER_ID`). A pending `status_alert_test_requests` row from Test Shelter 2's admin was picked up by
`processTestRequests`, the cron path, which mails through `send()`. The server log (dev logs instead of mailing, and now
also logs the From name):

```
status-alerts: [logged, not mailed] to dev-signin-admin-sd69f66@example.invalid
From: Test Shelter 2 status (via CooperJaidee)
Subject: [localhost:3001] Test: status alerts reach you
```

So `send()` on the cron names the shelter it mails, not the request's (Lanna's). The cancelled-visit notice goes through
the same `send()`, and through `tellAdmins` with the names #1956 already read, so it shares this path. **But the
item's done-when names a cancelled-visit notice, and none was driven.** That is why `#g5z6q` is left unticked for the
planner to judge. The test request row (id 30, `sent`) and run 9220 were left in dev, which is disposable.

## 2. The alert run's subrequests (#gbfki): fixed, plus three per Drive-connected shelter

**Method: read from dev's heartbeat rows and reasoned from the code. Not a Worker run with two connected shelters.**
Dev (`qxkmhwybjggxvsfxsxbd`) has **21 shelters**. Its heartbeat notes (written by the test Worker, `status_alert_runs`,
2026-11-26 to 2026-11-30) show `status-alerts` at **20–21 per tick**. One tick showed 32, a tick that mailed. So the
cost does **not** scale with shelters as such. Twenty shelters add nothing to it.

It scales with **Drive-connected shelters**. Dev has exactly one, Test Shelter 2. The route runs
`checkShelterDriveTokens` after the alert run, and for each `shelter_drive_credentials` row it spent:

1. a Google token fetch (the probe, unavoidable: it is the check);
2. a `shelters` read for the shelter's name;
3. an update of the row.

So, before: **about 18 fixed + 3 per Drive-connected shelter**. The `driveMirror:<key>` rows from `#stspl` cost
nothing extra, because they go in the one existing upsert. A shelter-audience mail adds reads only on a tick that
mails. With other stages near the 50 cap, each newly connected shelter takes three from the jobs at the back of the
queue (#1950).

**Built:** the name read is embedded in the one credentials select (`shelters(name, display_name, short_name)`,
over the `shelter_id` foreign key, proved on dev to return the row as an object). The token mails take their names
from it. So the per-shelter cost is **2, down from 3**, and the names fix costs no extra read here.

**Not built, and priced for the planner:** the update per shelter could become one batched write, but an upsert
would hit the table's NOT NULL insert path. It would need an RPC or a migration, so it was left alone. Slicing the
token probes across ticks (a shelter checked every Nth tick) would make the cost flat. A second cron trigger is the
other option, but the free plan's cron-trigger allowance was not read here. At 2 per shelter the stage reaches about
40 with 11 connected shelters, so this matters only well past today's one live shelter.

**The counts are a floor** (`worker/subrequests.mjs` cannot see a library holding its own `fetch`). The after-figure
(2 per shelter) is **reasoned, not read off a Worker tick**. It shows on the test Worker's heartbeat after the next
test deploy.

## 3. `scripts/check-status-alerts.mjs --env`: not added, on purpose

The brief's premise was that this script's `loadEnv("test")` is why production's heartbeat could not be read. It is
not a heartbeat reader. It is a **rollback harness that runs migration 0098's DDL** inside `begin … rollback`, and it
refuses any project but dev. A `--env production` flag would run migration DDL against production. Even rolled
back, that is a production write path, not a read. So it was not added.

**The heartbeat reader already exists:** `node scripts/check-production.mjs calendar-cron` prints `worker heartbeat:
… <note>`, including the `subrequests:` breakdown, and takes `--env test|uat`. From this worktree it stopped with
`.env.deploy.production is missing or empty`, because the worktree has no production env file and none was copied in.
That is the answer to the brief's open question. The production reading for `#7dicq` can be taken by that command from
a checkout that holds the file.
