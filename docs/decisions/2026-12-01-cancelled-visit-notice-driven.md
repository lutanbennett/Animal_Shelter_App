# The cancelled-visit notice was driven, not composed — and the harness was proved able to fail (#g5z6q)

2026-12-01, stream `calendar-cancel-proof`. Item: `#g5z6q`. Closes the one clause
`docs/decisions/2026-12-01-alert-run-after-count.md` §6 left open.

## What was missing, and what it was NOT

`#1949` fixed who receives the notice; `#1962` and `#1963` fixed the shelter **name** inside it
(`shelterNamesOf(shelterId)` on every cron-reached caller) and listed every call site with a verdict. What no
stream had done was **run `pollShelterCalendar` and watch a notice come out of it** for a shelter that is not the
fallback. #1963 composed the message with the real functions and said so plainly: *"no cancellation was pressed"*.

**It was NOT blocked on a Google account.** §6 of that file reads *"needs a working calendar connection on that
shelter"*, and the item was tagged as waiting on Lutan on that basis. That inference was never tested. The item is
about **which shelter the message names**, and nothing in that question lives at Google — the name is read from the
database after the event has been applied. Stubbing Google's two endpoints leaves the whole of the app's own path
real, which is the part that was ever in doubt.

## What was driven

A throwaway script (`scripts/_cancel-proof.mjs`, run and deleted, never committed) against the **dev database**,
driving the real exported `pollShelterCalendar` twice: once as the baseline run that only earns a sync token, then
once with the event reported cancelled.

Real: the dev database and its rows, `pollShelterCalendar`, `decideChange`, `taggedEnv`, `apply`, `tellAdmins`,
`adminEmailsOf`, `shelterNamesOf`, `cancelledVisitLine`, `calendarNoticeFooter`, `shelterSenderName`, `send`.

Stubbed, and nothing else:

- **Google's two endpoints** — `oauth2.googleapis.com/token` and `www.googleapis.com/calendar/v3/calendars/…` —
  through `globalThis.fetch`, with every other request (Supabase included) passed to the real `fetch`.
- **Next's own framework modules**, as `scripts/test-support/resolve-hooks.mjs` already does for `npm test`:
  `next/server`, `next/navigation`, `next/cache`, `server-only`, and `next/headers`.
  **`next/headers` was made to return the FALLBACK shelter's `x-shelter-id`**, which is the condition the Worker's
  cron actually runs in. That is deliberate: it is the state in which the bug produced the wrong name, so anything
  still reading the request scope reads *Lanna Care* here.
- **No application code was stubbed, patched or branched for the run.**

Disposable rows were made for it (a clinic, a scheduled visit carrying a calendar event id) and deleted afterwards;
the run prints `visit rows left: 0`.

**One thing the run had to get right to mean anything:** a newly inserted visit is marked out of date so the sweep
will push it to Google, and in that state `decideChange` answers **`clash`**, not `cancel` — the first run did
exactly that and proved nothing. A visit that a calendar event can exist for has already been synced, so the script
puts it in that state and **asserts it** before polling, rather than discovering it afterwards.

## The result, unedited

```
fallback shelter (DEV_SHELTER_ID): lanna {"display":"Lanna Care for Animals","short":"Lanna Care"}
shelter under test:               test-shelter-2 d69f66f9-0cc0-4d2b-a3b2-f80fdca7ff57 {"display":"Test Shelter 2","short":"Test Shelter 2"}
admins of test-shelter-2: ["dev-signin-admin-sd69f66@example.invalid"]

--- run 2 (the cancellation) ---
status-alerts: [logged, not mailed] to dev-signin-admin-sd69f66@example.invalid
From: Test Shelter 2 status (via CooperJaidee)
Subject: [localhost:3011] [DEV] Vet visit cancelled in the calendar: Cancel-proof Vet (disposable) - Proof Dog (cn7gk, disposable) on 2026-12-04

Cancel-proof Vet (disposable) - Proof Dog (cn7gk, disposable) on 2026-12-04 was cancelled in your calendar; it is cancelled in Test Shelter 2 too.

It is a change made in the shelter calendar, picked up by the dev Test Shelter 2 system (http://localhost:3011). If this was a mistake, open the visit and set it back to scheduled.
{"configured":true,"moved":0,"cancelled":1,"imported":0,"clashes":0}

visit after: {"status":"cancelled","notes":"Cancelled from Google Calendar"}

PASS  the visit was cancelled
PASS  the poll counted one cancellation
PASS  a notice was composed
PASS  the notice names "Test Shelter 2"
PASS  the notice does NOT name the fallback "Lanna Care"
PASS  the From name is the shelter's own
```

No mail left the machine: on dev `send()` writes the message to the console and sends nothing
(`src/lib/status/alerts.ts`), and the only admin address is a dev sign-in `@example.invalid` one.

## The negative control — six passes mean nothing without it

A harness that cannot fail has not tested anything. So line 92 of `src/lib/clinics/calendar-poll.ts` was
temporarily changed back to `shelterNames()` — the bug exactly as it was — and the same run gave:

```
From: Lanna Care for Animals status (via CooperJaidee)
PASS  the visit was cancelled
PASS  the poll counted one cancellation
PASS  a notice was composed
FAIL  the notice names "Test Shelter 2"
FAIL  the notice does NOT name the fallback "Lanna Care"
FAIL  the From name is the shelter's own
```

The file was restored with `git checkout --` and `git status` confirmed clean before anything else was done.
**That is the result that makes the six passes worth having**: the three naming checks fail on the old code and
pass on the new, and the three mechanical ones are unaffected either way.

## Two things measured on the way, which explain why nobody noticed the bug

§3 of the earlier file said *"which shelters those rows belong to was not established"*. Established now, on dev:

- **All three `calendar_sync_state` rows belong to one shelter — `ab3ecaac…`, which is `lanna`, the fallback.**
  So no shelter other than the fallback has ever been polled, and for the fallback the wrong answer and the right
  answer are the same string. The bug could not have shown itself here however long it ran.
- **`shelter_calendar_credentials` is empty on dev**, so all three rows are the environment's own calendar
  (`source: "env"`), not a shelter's connection. A *shelter's* calendar connection has never existed on dev.

Neither is a fault to fix; both are why "it works on dev" was never evidence.

## What is still not proved, stated plainly

**Google's own wire.** The event shape fed in (`{ id, status: "cancelled" }`, and the by-id lookup carrying
`extendedProperties.private.env`) is taken from the types and handling already in `calendar-poll.ts`, not from a
live response captured today. If Google changed `events.list`, this run would not notice — but that is a question
about the calendar sync, not about which shelter a notice names, and it is the same for every other stage of the
poll.

**A real Google cancellation on a real second shelter's calendar** remains unrun, and still needs a Google grant
that is Lutan's. It would add nothing to the naming question, which is why `#g5z6q` is ticked rather than held
open against it.

## How to run it again

The script is deliberately not committed — it writes to the dev database and exists to answer one question. It is
reproduced in full in this stream's PR body, and the pieces it needs are all here: the resolver hooks pattern
(`scripts/check-cards-count.mjs`), `--experimental-transform-types` (plain strip-only cannot load
`src/lib/google/drive.ts`, which uses a TypeScript parameter property), and `node --env-file=.env.local`.
