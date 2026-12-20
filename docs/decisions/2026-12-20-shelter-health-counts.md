# Shelter health counts: the daily total of open reviews, and the reads behind it

**2026-12-20. Backlog `#dhlth` t2. Migration `0588`, dev only.** The repository is public: no real supplier, person or amount here.
Figures are the dev database, read 2026-12-20, 29 shelters. Nothing here needs Lutan.

Step zero: nothing stored a daily total (`git grep open_review|review_snapshot|shelter_review` in migrations: no hits); `0585` held the counts only.

## 1. The one definition of the total (`private.waiting_total(shelter)`)

**Tasks, not records.** The total is every key `private.waiting_counts_for()` returns **except `overlap.*`, minus
`overlap.profile_photo_and_photo_waiting`**. Reason: `photos.residents` owns a photo waiting for approval, so the resident also listed
under `documents.awaiting` would be counted twice. `overlap.bill_no_supplier_and_no_file` is **not** subtracted: two different jobs on one bill and
the hub shows both (review-hub-shape section 3). Translations (missing, proposed, stale) are included, as the hub shows them.
**The hub shows no single total today**, so this is the definition; it is the only place it lives (SQL). The graphs read the stored figure and never add keys.
Check on dev, shelter `lanna`: the keys summed to 861, minus the profile-photo overlap 4 = 857; the stored total is 857.
**Finding for the planner:** on dev, `translations.missing` is 676 of that 857, so the line will mostly follow translation work. The definition is as the hub shows; whether a second line without translations is wanted is for t3's design.

## 2. The console's read: a function of its own, not a widening

`public.product_admin_waiting_counts()` (shelter, queue key, whole number) and `public.product_admin_waiting_history(n)` (shelter, day, total), both asking
`is_product_admin()` themselves. `product_admin_shelters()` has been restated a dozen times since 0411 and a restatement silently undoes a later one; a drop loses its owner and grants.
Counts and keys only. Owned by `postgres` like `waiting_counts()` (they must read past RLS), declared in `docs/hard-coded-security-registry.json`.

## 3. The table: `shelter_waiting_daily(shelter_id, day, total)`, primary key (shelter, day)

Row security on, **no policy and no grant to any login**: the doors are the only way in. A second run on the same day **refreshes** that day's figure (the later reading is the truer one; the job runs once a day anyway).
The day is the shelter's own (`shelter_time_zone()`), cascades with the shelter.

## 4. Two doors

- `public.waiting_history(n)`: the shelter's own days, **only if `is_admin()`** (that is `/admin/status`'s gate). **Finding:** should the `hub.waiting` card also read it? The status page is Admin alone, and the person a reviewer talks to is not Admin; if the manager should see the trend it is a card-governed read on the review hub. Not widened.
- `public.product_admin_waiting_history(n)`: every shelter's, for a product administrator.

## 5. The job

`public.record_waiting_totals()`: service role only (refuses any login), loops every shelter, **each in its own sub-transaction so one failing never stops the others**, returns one row each (`out_shelter`, `out_total`, `out_error`).
Called by `POST /api/health/snapshot` (bearer = service-role key, proxy lets it through), from `runHealthSnapshot` in `worker/index.mjs` on the **02:00 UTC tick** beside the daily notice, on the platform host. A failure shows as `health-snapshot: failed` in the stage report (the same place the other jobs show theirs); a partial failure answers 207.
**Closed and trial shelters are included**: the history must not get a hole while a shelter is paused or trialling, and it reads and writes the database only (no archived skip, recorded in the worker comment as the scheduled-writers check requires). **UAT has no timer, so its table is empty until a row is written by calling the route by hand.**
**A missed day is a gap**: no row, never a zero.

## 6. Keeping it, and cost

Kept forever, nothing deleted: 365 rows a shelter a year, so **3,650 rows a year for ten shelters** (a few hundred KB).
**Timing, dev, 29 shelters in one pass: 1.4 to 1.8 s** (two runs, machine CPU load 63 per cent at the time, other streams building). About 55 ms a shelter; the translations label loop (a scan per label table per shelter) dominates. Fine for the timer.

## 7. Proof

`supabase/harness/shelter_health_counts.sql` (rolls back; sets claims incl. anon): product admin sees both shelters, a shelter's Admin only their own, a non-Admin of the same shelter, an ordinary login and anon nothing; no login runs the writer; two runs leave one row per shelter; total excludes the overlap rows. Result: `HARNESS OK dhlth`.
The job called twice on dev through the service role: 29 rows, 0 errors both times, 29 stored rows, one per shelter.

## 8. Specification for the next stream (the graph; not built here)

- Readers, `src/lib/health/counts.ts`: `historiesFrom(rows)` for the console (rpc `product_admin_waiting_history`, one `{shelterId, points:[{day,total}]}` per shelter, days ascending), `ownHistoryFrom(rows)` for `/admin/status` (rpc `waiting_history`), `countsFrom(rows)` for the per-queue columns behind the card (rpc `product_admin_waiting_counts`). `trend(points)` gives `{direction, pct}`.
- **A gap is an absent day**, drawn as a break in the line; never a zero. A day with total 0 is a real zero.
- Ask for 31 days; the arrow and percentage compare the **first and last point present**. **Fewer than two points: no arrow, no percentage** (say "not enough days yet"). **First value zero: arrow only, no percentage** (never infinity, never 0). One component for both places, as t4 requires.
- The console is gated by `isProductAdmin()`; no action on it.
