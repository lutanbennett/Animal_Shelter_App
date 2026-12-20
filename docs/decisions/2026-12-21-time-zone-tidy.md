# Time zone step 1: every place that works out a day or a time asks `format.ts` (`#regst` t5)

Specification: `docs/decisions/2026-12-20-time-zone-report.md`, section D, K row 1, F2, F3 and G. No migration, no SQL, nothing on the Pi.

## What changed

- **`src/lib/format.ts`** gained the helpers, each taking an optional zone that defaults to `SHELTER_TIME_ZONE`:
  `zonedMoment(day, hour, minute)`, `shelterMidnight`, `shelterNoon`, `shelterDayOf`, `shelterClock`,
  `shelterDateTimeWithOffset`, and `todayIso(now, zone)`. `zonedMoment` measures the offset at the *answer*, not
  the question, so it is right on a day the clocks change (New York 8 Mar 2026 is 23 hours, 1 Nov 25; Sydney
  4 Oct 23, 5 Apr 25). `shelterOffsetMs` (one offset reused across a day) is gone.
- **`dateParts()` now reads the shelter's clock** (it read the runtime's). A date-only value ("2026-09-20") is read as the
  calendar day it is, in every zone.
- **`SHELTER_OFFSET_MS` is deleted** from `calendar-event.ts`; `bangkokDateTime` became `shelterCalendarTime`.
- **Places routed** (all section D rows): adopter-update, triage (clock, day bounds, the booked time), RegionForm fallback,
  RecordRowActions (the browser's "today"), could-not-help, recent-changes, calendar-event, calendar-poll, calendar-sync,
  shelter-visits, flat-filter, stock-receipts, photos/dates, site/spending, onboarding import, residents/export, the
  upcoming-visits labels, the assistant's day words (`assistant/text.ts`) and the clinic-visit edit form's datetime value.
- **Found beyond the list:** `src/app/medical/triage/actions.ts` took a `"+07:00"` from `scripts/lib/visit-report-file.mjs`
  (`SHELTER_OFFSET`) in three places, so the text search for `+07:00` in `src` never saw it. Routed through `zonedMoment`.
  The script's own constant is untouched (scripts are not this stream's).

## Where a person could see a difference

Only `dateParts()`. `formatDateTime`, `formatDate`, `formatAxisDate` and `formatMonth` drew the clock of whatever process ran
them. Measured on the old code: `formatDateTime("2026-12-19T19:30:00Z")` printed `19 Dec 2026, 19:30` under `TZ=UTC` and
`20 Dec 2026, 2:30` under Thai time. **Which zone the live Pi process runs in is not established from the repo**:
`scripts/pi/lanna-care.service` sets no `TZ`, so it inherits the Pi's system zone, which this stream did not read (the Pi is
not to be touched). If that zone is not Bangkok, any server-drawn time on the Pi (a time in a list or a card rendered on
the server) showed the wrong hour and now shows the shelter's. A client-drawn time on a Thai phone was always right.
If the Pi is already on Bangkok time, nothing visible changes. Release note: see the PR.

## What is stored does not move (proved in `src/lib/format-zones.test.mjs`, Thailand)

- A stock receipt's noon: `shelterDateTimeWithOffset(shelterNoon(day))` is `"<day>T12:00:00+07:00"`, the same string as before.
- An adopter update's day: `todayIso(at)` equals `new Date(at + 7h).toISOString().slice(0, 10)` over five instants either side of midnight.
- A photo's taken day: `shelterDayOf(iso)` equals the old `toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" })`.
- The calendar: five invented visits through the old and the new `buildCalendarEvent`: 5 of 5 identical, letter for letter (nothing sent to Google).
- Triage's inclusive end bound `T23:59:59+07:00` is now the next midnight minus one second: the same instant.

## Faults found, not fixed (for the planner to file)

- `src/lib/clinics/visit-form.ts` (`checkNewVisit`) does `new Date(appointmentDateLocal)` on a `datetime-local` value (no
  offset): on a server in UTC that reads the shelter's wall time as UTC. Not in section D, not touched; whether the form
  sends an offset was not checked. It is the same class as the edit form's `toLocalInput`, which now shows the shelter's clock.
- `src/app/admin/assistant/export/route.ts:29` and `src/lib/merch/supplier-email.ts:133` name a day by the UTC date (report D).
- Scripts (`scripts/lib/visit-report-file.mjs`, `upload-blood-work.mjs`) keep their own `+07:00` (report E).

## The guard

`scripts/check-shelter-dates.mjs` now fails on `+07:00`, `Asia/Bangkok` or a `7 * 60 * 60 * 1000`-shaped sum in any
non-test `src` file other than `format.ts` and `region.ts` (the stored default the setting will replace), comments aside. It is
in `npm run lint`. Proved: a probe file with `+07:00` made it print FAIL and exit 1.

## Daylight saving and the day length

No helper adds 24 hours to an instant or uses a fixed offset. Calendar-day arithmetic stays `addDaysIso` (UTC date maths on a
date string), which the report found safe.

## Still left for the app to read the setting (`#regst` t8)

`SHELTER_TIME_ZONE` is still a literal: reading `shelters.time_zone` (0589) per request, passing the zone to the browser in the page,
the `zone` argument every helper already takes, the `src/lib/region.ts` default, `RegionForm`'s fallback, and teaching
`check-shelter-today.mjs` / `check-shelter-dates.mjs` the setting. Then the worker's two daily e-mails.
