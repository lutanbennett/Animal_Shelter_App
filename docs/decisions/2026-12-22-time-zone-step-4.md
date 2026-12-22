# Time zone step 4: the app and the once-a-day jobs read each shelter's own zone (`#regst` t8)

No migration. Specification: `docs/decisions/2026-12-20-time-zone-report.md` sections J and K batch 4; the function it reads is `shelter_time_zone()` (0597, owner fixed by 0599).

## How "per request" is done, and why not a global

`shelterRegionOfRequest()` (already there, `src/lib/shelter-settings.ts`) reads `shelters.time_zone` once per request. The zone now travels two ways, both explicit:

- **Server:** `getT()` already returns `region`; a page takes `region.timeZone` and passes it as the `zone` argument every `format.ts` helper has.
- **Browser:** `ProseRegion` gained `timeZone`; the layout's `I18nProvider` carries it, and a client component calls `useShelterZone()`. The zone comes **from the page, not the phone**.

**Rejected: a module-level "current zone" that format.ts defaults to.** A Worker/Node process serves many shelters' requests at once, so a global set by one request would be read by another's. An `AsyncLocalStorage` cannot be entered reliably from a layout (siblings render apart) and cannot be imported by client code. Passing the zone costs a diff per call site and is wrong for no shelter.

`SHELTER_TIME_ZONE` stays as the **one named fallback** (no shelter, or a failed read). `region.ts`'s fallback now *is* that constant, `RegionForm`'s fallback is `FALLBACK_REGION.timeZone`, and `check-shelter-dates.mjs` no longer exempts `region.ts` from naming a zone.

## Routed in this PR (the zone is read, not assumed)

- The assistant: `isoLocal`, `plusDays`, `parseDate` take a zone; `ParseContext.zone` reaches the eight intents that resolve "today", "tomorrow" and weekday names; the cards' date `max` and default read `useShelterZone()`.
- `RecordRowActions`: the confirm line's "today".
- `/upcoming-visits`: today, the overdue/today/tomorrow grouping, each visit's day and clock time, and the lookback bound, all on the shelter's zone (`shelter-visits.ts`, `linkable.ts visitDate`, `VetVisitsView`). This is the page the driven proof uses.
- The supplier email is dated the shelter's day (it was the UTC date, report D).

## The once-a-day jobs

`worker/morning.mjs`: a shelter's morning is the 15-minute tick in which its own clock reads 09:00-09:14. The Worker reads `shelters(id, time_zone)` once per 10 minutes (one subrequest, cached in the isolate), and sends the routes `{ shelters: [due ids], unowned }`. `merch-supplier-emails` and `holding-daily-notice` do only those shelters; a request with no body does everything, as before. Thailand's tick is still 02:00 UTC. **A failed zone read falls back to the old 02:00 UTC tick for everyone**, so a hiccup can only make a job run as it always did, never silently not run.

## NOT done, and why (for the planner to file)

- **`health-snapshot` (`record_waiting_totals`) is unchanged and still runs on the 02:00 UTC tick.** It is the "shelter-health-counts" job. Doing it per shelter needs a migration: the function loops every shelter in one call and stamps the day with `shelter_time_zone()`, which has **no shelter header in a service-role call, so it is the Bangkok fallback for every shelter** (0588 line 51). A non-Thai shelter's `shelter_waiting_daily.day` would be the Bangkok date. The fix is a new migration (use the looped shelter's own `s.time_zone`) plus a per-shelter parameter. This batch carries no migration, so it stops here. Every shelter is Thailand today, so nothing is wrong yet.
- **About 400 call sites still use the helpers' default zone** (the fallback): the other pages' `todayIso()`, `formatDate`/`formatDateTime`, the server actions that stamp a day, the clinic calendar, exports. They are unchanged for Thailand and wrong only for a shelter on another zone. The pattern to copy is the upcoming-visits page; the guard in `check-shelter-dates.mjs` already stops new fixed offsets. `ConfirmList` and `WeighFirstList` still call `shelterTime` with no zone.
- **The console zone stays read-only** (2026-12-21 decision): editing it waits on Lutan's answer about moment-kind records.

## Proof

See the test plan: a second shelter set to a non-Bangkok zone on dev, a driven login on it, `/upcoming-visits`, the zone restored afterwards.
