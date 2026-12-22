# Time zone step 5: scripts and loaders take the shelter's zone (#regst t9)

2026-12-22. Section K, batch 5 of `2026-12-20-time-zone-report.md`. No migration.

## What changed
- `scripts/lib/shelter-zone.mjs` is the one helper. Order: `--time-zone <IANA zone>`, then `shelters.time_zone` of the shelter the run is for, then Asia/Bangkok as a **stated** fallback. A bad `--time-zone` stops the run. Each loader prints `time zone: <zone> (<source>)` on stderr and carries `timeZone` in its JSON result.
- Loaders now taking it: `upload-blood-work`, `load-visit-docs` (+ `lib/visit-report-file`), `load-bills` (+ `lib/bills-load`, `bills-visits`, `bills-deliveries`), `load-bills-inbox`, `drive-move-existing`. Local times are built as `timestamp at time zone <zone>` instead of a fixed `+07:00`, so a zone with daylight saving is right too.
- `lib/visit-report-file.mjs` keeps `SHELTER_TZ` as the fallback because `src/app/medical/triage/actions.ts` still imports it (step 4 left src alone).
- `check-shelter-today` asserts the no-header fallback as before, and now also, with the dev shelter's header, that `shelter_time_zone()` returns the shelter's own setting and that `shelter_date()` follows it across UTC, Bangkok, Los Angeles and Kiritimati (changed inside the rollback). `check-shelter-dates` keeps its four process zones and reads the dev shelter's setting when it can (it says so when it cannot).

## Proof nothing changes in Thailand
Every dev shelter is Asia/Bangkok. `upload-blood-work lookup`, `load-visit-docs lookup` and `drive-move-existing` (dry run) give byte-identical output to `origin/main` apart from the new stderr zone line. `load-bills` and `load-bills-inbox` need real input files; they are covered by unit tests (`bills-load`, `bills-visits`, `visit-report-file`: 42 pass) and the SQL for the default zone is the old meaning.

## Deliberately left alone
- `gen-backlog.mjs`, `check-decision-dates.mjs`, `lib/backlog-waiting.mjs`, `check-backlog-waiting.mjs`: repo tooling about the developer's own calendar, not a shelter.
- `throwaway-utc-date-audit.mjs`: a one-off audit.
- `fix-panda-placements.mjs`: a one-off correction for one named animal on one shelter, already run.
- `correct-resident.mjs` (`start_bkk` comparison) and `resend-calendar-reasons.mjs`: no shelter is in scope in either script (the second uses the service client across the table). Teaching them needs a shelter argument first; a follow-up if they are used again.
- `check-midnight-dates.mjs`, `check-daily-count.mjs`, `check-stock-deliveries.mjs`, the Thai fixtures in other `check-*.mjs`: tests with fixed Thai fixtures, which is what they prove.

## Found, not fixed (for the planner to file)
1. `public_shelter_stats` errors with "more than one row returned by a subquery" on dev (anon, with a shelter header): its `public_stat_switches` subqueries (0391) are not scoped by shelter and the table now holds a row per shelter. `check-shelter-today` sections D and F stop there, as they already stopped earlier (the harness needed a shelter header for `maintenance`; this PR adds it). Sections A to C pass.
2. `upload-blood-work lookup` and `load-visit-docs lookup` fail on dev with `relation "clinics" does not exist` on origin/main too (vet-flag-merge's area).
3. `record_waiting_totals()` / health-snapshot still stamps the Bangkok day: needs a migration, not this batch.
