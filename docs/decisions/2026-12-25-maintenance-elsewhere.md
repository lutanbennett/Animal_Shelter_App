# Maintenance jobs with a typed place (#jbplc)

Lutan, 2026-12-24: *"Yes, allow it"*. The truck, the front gate, the water pump and the office computer are real jobs.

## t1: what the database allowed (read from the migrations, then applied as 0635)

- **Table:** `maintenance.zone_id` was already nullable (0001). No NOT NULL or check stopped a job with no zone.
- **The only blocker** was `maintenance_before_write()` (0033, 0073, last redefined in 0182), which raised "needs a zone or an enclosure". 0635 replaces it, keeping 0182's progress check and 0073's `shelter_today()`, and now accepts a typed place.
- **Policies:** the maintenance policies (0141, 0149, 0179) ask `has_permission(...)` only and never read `zone_id` or `enclosure_id`, so an Elsewhere job is seen and changed by the same cards as any other. No policy was changed.
- **Views:** `maintenance_job_cost` (0189) is keyed on the job, not its place. Nothing joined on zone as required.
- **Added:** `place_text` (text, 1 to 120 characters once trimmed) and `maintenance_has_a_place` (enclosure, zone or place_text must be set). Re-runnable. Applied to dev.

## t2: the app

- Form: a "Somewhere else" tick hides the zone and enclosure and asks for the place. `selectLocation` now says what to add, including the typed place.
- Shown as **Elsewhere › the typed place** on the board card, the job page and My tasks. The board's zone filter has an **Elsewhere** choice.
- The typed place is only kept when no enclosure or zone is chosen, so it never contradicts them.
- No new control: the form and the actions are the ones that already ask `maintenance.jobs`.

## Not proved, found, not fixed

- No rolled-back harness setting `request.jwt.claims` was written. The proof that policies still show the job is a login holding exactly `do_maintenance` that saved and then read the job back through the board.
- Lao: `lo.ts` has no maintenance area, so Lao falls back to English for these strings (`mulng-lao-4` owns Lao).
- Thai wording is unreviewed by a Thai speaker (said in the release note).
- Drive folder naming (`drive-sync.ts`, the attachments route) uses `zones?.name ?? "—"`, so an Elsewhere job's Drive folder is named with a dash for the zone. Found, not fixed.
