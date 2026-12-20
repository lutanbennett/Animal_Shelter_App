# Time zone report: where the app assumes Thai time, and the safe order to change it (`#regst` t4)

A report. **No code, migration or setting was changed.** Measured 2026-12-20 on `main` (07075fa1d) and on the dev database
(`qxkmhwybjggxvsfxsxbd`, read-only, every query inside `begin read only … rollback`). Every shelter today is in Thailand.

## A. What `#regst` t1 must provide (the next batch reads this first)

1. **Store the zone as an IANA NAME** (`Asia/Bangkok`, `America/New_York`, `Australia/Sydney`), never an offset such as `+07:00`.
   A fixed offset cannot follow daylight saving, and the code already has six places that pretend to (section G).
2. **Validate the name against `pg_timezone_names` when it is saved** (the console RPC refuses an unknown name), and read it
   in ONE SQL function. That function exists: `shelter_time_zone()` (0197) is `select 'Asia/Bangkok'::text`, declared `IMMUTABLE`.
   Everything that is already right in SQL goes through it. The setting becomes the answer to that function. **It must stop
   being `IMMUTABLE`** (an immutable function may not read a table) and must take its shelter from the same place the per-shelter
   policies do, so a function called inside a policy or a view still answers per shelter.
3. **Default `Asia/Bangkok`, backfilled onto every existing shelter in the same migration.** Then nothing moves on the day it ships.
   A new shelter with no value falls back to Bangkok *and says so*, never to UTC (UTC is the Supabase session zone, and is what
   the faults in section F are made of).
4. **May it change after a shelter has records? Recommend: set freely while the shelter holds none; afterwards only through the
   platform console, which no shelter login can write, and only after it shows the count of records whose day would change.**
   Dates stored as a DAY never move (section H). Dates stored as a MOMENT and turned into a day when read DO move, and nothing
   in the database protects them. So a later change is a data decision, not a toggle.
5. **The app side needs the same one door.** `SHELTER_TIME_ZONE` in `src/lib/format.ts` is a literal. It must read the same
   setting per request (the server knows the shelter; the browser gets it in the page), and the browser must never decide the day
   from the phone's own clock.
6. One thing t1 must NOT do: add a second zone value anywhere (a column on the site settings, a worker variable). The calendar,
   the daily jobs and the scripts must all read the one.

## B. One page for Lutan, in plain English

**How big is it?** Smaller than it looked, and the middle of it is already tidy. About two thirds of the places that decide "what
day is it" already ask one question ("what is today at the shelter?") instead of saying Thailand each time, and in the app
that is about nine in ten places. So most of the change is **one setting that those places already read**. What is left is a
short list of places that say Thailand directly (about 18 files in the app and 12 things in the database), plus one habit
that is wrong already: some bits ask the database's own clock, which is London-style UTC time.

**What would go wrong for a shelter abroad if nothing were done?** Nothing would crash. Things would be quietly a day out.
A New York shelter saving a dose at 8 pm on 21 December would find it filed under 22 December, because the app counts the day
in Thai time. A Sydney shelter saving something at 2 am on 22 December would find it filed under 21 December. A visit booked
for "tomorrow" in New York would be accepted on the evening it should be refused. Reports, "overdue" lists and the monthly
figures would all be a day wrong for several hours every day. The once-a-day jobs would run at 9 pm in New York.

**One thing is wrong in Thailand today** (nobody has said so yet): between midnight and 7 am, a new bill's date and a bill's
"paid on" date default to YESTERDAY, and the vaccination-due and blood-test-due lists count from yesterday. That is a small
fault with a small fix, and it is worth doing whatever happens to the time zone.

**What do I recommend?** Four small steps, in this order, only one of which touches the database structure:
(1) tidy the app so every place asks the one question, changing no behaviour; (2) fix the midnight-to-7 am faults in the
database; (3) build the setting (that is `#regst` t1) and make the database answer from it; (4) make the app and the
once-a-day jobs follow it. Step 1 is worth having on its own, takes about one stream, and cannot hurt a Thai shelter.
Records already saved stay on the day they were saved.

## C. The live list: the database (dev catalogue, not the migration files)

Method: `pg_proc`, `pg_views`, `information_schema.columns`, `pg_constraint`, `pg_policies`, `pg_trigger`, `cron.job`, searched
for `Bangkok`, `+07`, `now()`, `current_date`, `current_timestamp`, `::date`, `date_trunc`, and the shelter helpers. "Last
defined" is the highest migration file that creates the object (a text search of the files, so read it as the file to open,
not as proof the body is unchanged since). 99 functions matched the first, loose pattern; about 80 of them only stamp an
instant (`updated_at = now()`, a token expiry, a 7-day purge) and carry no idea of "day": **safe, not listed**.

**The one source.** `shelter_time_zone()` (0197, a literal), `shelter_today()` and `shelter_date(timestamptz)` (0073) are
`(now() at time zone shelter_time_zone())::date` and `(p_at at time zone shelter_time_zone())::date`.

**Class key:** **R** a rule that refuses a save; **D** decides which DAY a record belongs to or which day a list counts from;
**P** presentation only. Route: **helper** (through `shelter_today`/`shelter_date`/`shelter_time_zone`), **literal** (the word
`Bangkok` in the body), **session** (`current_date`, which follows the database session, UTC on Supabase: proved in section I).

| Object | Last defined | Class | Route |
|---|---|---|---|
| `clinic_visits_linked_rx_not_future` (trigger fn) | 0172 | R | helper |
| `prescriptions_visit_not_in_future` (trigger fn) | 0172 | R | helper |
| `handle_deceased_placement` (death cascade) | 0172 | D | helper |
| `correct_intake_date` | 0358 | R/D | helper |
| `desexing_signups_gate` (+ an hourly rate limit, instants) | 0297 | R | helper + now |
| `maintenance_before_write` (stamps completed day) | 0182 | D | helper + now |
| `recurring_jobs_reset_overdue_from`, `record_recurring_job`, `reassign_recurring_job`, `recurrence_occurs_on` | 0095 / 0353 | D | helper |
| `weigh_first_visits` | 0564 | R | helper |
| `cashflow_forecast`, `immunization_due_dates`, `diet_usage` | 0558 / 0183 / 0340 | D | helper (+ month arithmetic, see G) |
| `issue_donation_receipt` | 0395 | D | helper |
| `role_row_live` | not read for this report | not classified | helper + now |
| `assign_pending_photo` (photo `taken_at` to a day) | 0218 | D | **literal** |
| `close_deposit` | 0554 | D | **literal** |
| `receive_invoice` (delivery day) | 0558 | D | **literal** |
| `bill_payees` (live = `starts_on <= current_date`) | 0553 | D | **session** |
| `remit_bills` (`coalesce(p_paid_on, current_date)`) | 0553 | D | **session** |
| `save_bill` (`coalesce(bill_date, current_date)`) | 0580 | D | **session** |
| `purge_donation_tax_ids` (`retain_until < current_date`, nightly) | 0397 | D, harmless | **session** |
| `trial_seed_sample_core` (sample data `current_date - n`) | 0558 | P | **session** |
| `shelter_time_zone()` itself | 0197 | the single source | literal |
| Defaults: `maintenance.date_created`, `recurring_jobs.starts_on`, `recurring_jobs.overdue_from`, `reels.date_taken`, `social_shares.shared_on`, `community_dog_outings.outing_on` | 0073 / 0095 / later | D | helper |
| Defaults: **`bills.bill_date`, `bill_remittances.paid_on`** | 0553 / 0580 area | D | **session** |
| Views: `public_desexing_drives`, `public_impact_figures`, `public_recent_adoptions`, `public_shelter_stats`, `resident_diet_round_status`, `special_diet_list` | 0343 / 0391 / 0195 / 0512 | D | helper |
| Views: **`vaccination_due` (0512), `blood_test_next_due` (0489)** | | D | **session** (`CURRENT_DATE`) |
| View: `records_awaiting_document` | 0586 | D | **literal** |
| Policies | n/a | | **none** names the zone, `now()` or a date (queried; zero rows) |
| Check constraints | n/a | | **none** (queried; zero rows) |
| `pg_cron` (`purge-assistant-actions` 03:17, `purge-donation-tax-ids` 03:41, `purge-write-requests` 03:29, all UTC) | | P | intervals and instants; "03:00 UTC" is a clock hour, not a day |

**Share, database:** 27 day-deciding objects go through the helper (15 functions, 6 views, 6 defaults) against 13 that do not
(3 literal functions, 5 session-date functions, 2 session defaults, 2 session views, 1 literal view): **about 68% already right.**

## D. The app's list (`src`, `worker`)

122 files mention `todayIso`, `SHELTER_TIME_ZONE` or one of the helpers (120 outside tests): the calendar day is asked of
`src/lib/format.ts` (`todayIso`, `shelterMidnight`, `shelterMonthKey`, `addDaysIso`). That is **about 87% of the places that
deal in days** (120 of about 138 files). The remaining 18 non-test files say Thailand in their own words:

| File | What it does | Class |
|---|---|---|
| `src/lib/format.ts` (`SHELTER_TIME_ZONE`, the helper's own literal) | the one app-side source | the door |
| `src/lib/clinics/calendar-event.ts` (`SHELTER_OFFSET_MS`, `+07:00`, `timeZone: "Asia/Bangkok"`) | the time written onto the calendar event | D (which day the event is on) |
| `src/lib/clinics/calendar-poll.ts` (`bangkokDay`, `+7*3600_000`) | the day a calendar change belongs to | D |
| `src/lib/clinics/calendar-sync.ts:283`, `shelter-visits.ts:43` (`T00:00:00+07:00`) | "from the start of today" bound for visits | D |
| `src/lib/residents/export.ts:154` | upcoming-visit bound | D |
| `src/lib/audit/recent-changes.ts:380` | start of a shelter day as an instant | D |
| `src/lib/assistant/could-not-help.ts:86-87` | from/to filter bounds | D |
| `src/lib/files/flat-filter.ts:37` | month filter on upload time | D |
| `src/lib/management/stock-receipts.ts:64` | a receipt day becomes `T12:00:00+07:00` (a moment) | D, stores a moment |
| `src/lib/photos/dates.ts:3` | a photo's taken time becomes a day | D |
| `src/lib/site/spending.ts:100` | a day for the public spending page | D |
| `src/lib/onboarding/import/load.ts:33` | today as `now + 7h` | D |
| `src/app/adopter-update/actions.ts:53` | the day a public submission was received, `now + 7h` | D |
| `src/app/medical/triage/actions.ts:69` | the time of day shown for triage | P |
| `src/app/upcoming-visits/page.tsx:65`, `VetVisitsView.tsx:106,196` | label for a day, built as noon `+07:00` | P (the label of a day, no zone effect except at ±12h) |
| `src/components/RecordRowActions.tsx:42` | "is this today" in the browser, with `timeZone: "Asia/Bangkok"` | R (the browser decides) |
| `src/lib/management/report.ts`, `src/lib/rounds/suggest.ts` | comment only; the code asks the helper | already right |
| Tests (about 10 files with `+07:00` fixtures) | fixtures | not a place |

**Dates decided by the person's own phone or the server's own clock (not Thai, not the shelter's):**

- `src/lib/format.ts` `dateParts()` reads `getDate()/getHours()` in **the runtime's zone**. A Cloudflare Worker runs in UTC, so a
  server-rendered `formatDateTime` shows the UTC clock. Proved: an instant of 02:30 Thai on 20 Dec reads day 19, hour 19 under
  `TZ=UTC` and day 20, hour 2 elsewhere (see F2). **A presentation fault that may exist in Thailand today.**
- `src/lib/assistant/text.ts:128-150` and `src/app/clinic-visits/[id]/edit/ClinicVisitEditForm.tsx:36` build "today" and a
  datetime-local value from `getFullYear()/getDate()/getHours()`: the browser's own clock. Fine while the staff are in the
  shelter's zone, a day out for a person travelling or a shelter in another zone.
- `src/app/admin/assistant/export/route.ts:29` and `src/lib/merch/supplier-email.ts:133` name a day by `toISOString().slice(0,10)`
  (the UTC date). `src/app/management/merch-shop/*` uses `toLocaleDateString("en-GB")` (runtime zone). Presentation / file names.
- `worker/index.mjs` cron: see section J.

## E. Scripts, in one paragraph

17 scripts say `Asia/Bangkok` or `+07:00`, plus `scripts/lib/{backlog-waiting,visit-report-file,bills-deliveries,bills-visits}.mjs`
and about a dozen `check-*.mjs` harnesses whose fixtures are Thai. Each is run by a person on this PC (loaders such as
`load-bills.mjs`, `upload-blood-work.mjs`, `drive-move-existing.mjs`; one-off repairs such as `correct-resident.mjs` and
`fix-panda-placements.mjs`; the repo's own tooling such as `gen-backlog.mjs` and `check-decision-dates.mjs`; and the throwaway
audit `throwaway-utc-date-audit.mjs`). **None runs for a shelter on its own, so none needs changing for a shelter abroad**;
a loader would take the zone as an argument the day someone loads another shelter's paper records. `check-shelter-today.mjs`
asserts `shelter_time_zone() = 'Asia/Bangkok'` and `check-shelter-dates.mjs` already tries UTC, Thailand, Los Angeles and
Kiritimati, so both guards will need to be taught the setting.

## F. Faults that are wrong in Thailand TODAY (reported, not fixed; for the planner to file)

1. **F1, `CURRENT_DATE` in the database.** Defaults `bills.bill_date` and `bill_remittances.paid_on`, the `coalesce(..., current_date)`
   in `save_bill` and `remit_bills`, the `CURRENT_DATE` in `vaccination_due` and `blood_test_next_due`, and `bill_payees`'s live
   test follow the database session's zone, which is UTC (dev: `current_setting('TimeZone')` = `UTC`). From 00:00 to 07:00 Thai,
   `current_date` is YESTERDAY: a bill saved with no date takes yesterday's, a due list counts from yesterday. Proved in section I (P1, P2).
2. **F2, `format.ts` `dateParts()` uses the runtime's zone** (above). Not proven in a browser here; proven as arithmetic only.
3. **F3, the browser decides "today" in `src/lib/assistant/text.ts`.** Fine in Thailand, a day out for a phone in another zone.

## G. Daylight saving, and where a fixed offset or a 24-hour day would break

Thailand has none, so none of this shows today. It breaks the first time a shelter is in a zone that has it:

- `src/lib/clinics/calendar-event.ts` `SHELTER_OFFSET_MS = 7*60*60*1000` and the literal `+07:00` it writes (the file says so itself).
- `src/lib/clinics/calendar-poll.ts` `bangkokDay` (`+7*3600_000`), `src/lib/onboarding/import/load.ts` and `adopter-update/actions.ts` (`+7*60*60*1000`).
- Every `T00:00:00+07:00` and `T12:00:00+07:00` string (about 10 files in section D).
- `shelterOffsetMs()` in `format.ts` measures the offset at one instant and `shelterMidnight()` reuses it: right for the day it is asked about, wrong across a changeover hour.
- Anything that adds 24 hours to get "tomorrow", or `86_400_000`: `addDays`-style helpers in `medical/triage/actions.ts`, `bills/void-check.ts`, `management/prescription-exceptions.ts`, `assistant/could-not-help.ts`. **Those four work on dates built in UTC, so they are pure calendar arithmetic and are safe.** The risk is only where they are applied to an instant.
- SQL: a day measured as `+ interval '1 day'` on a `timestamptz` is 23 or 25 hours across a changeover; on a `date` it is safe. `immunization_due_dates` and `cashflow_forecast` step months on dates (safe). `weigh_first_visits` uses `shelter_date(...) - 1` (safe).
- Proved (P6): 8 Mar 2026 in New York is 23 hours; 5 Apr 2026 in Sydney is 25.

## H. Records already saved never move

| Kind | Stored as | Moves if the zone changed? | What protects it |
|---|---|---|---|
| Intake date, dose date, diet start/end, vaccination/weight day, bill date, paid-on, job `starts_on`, `date_created`, reel and share dates, outing day | a **day** (`date`) | **No** | the column is a date; nothing recomputes it |
| Deaths and adoptions (`placement_history.start_date`) | a **moment** (`timestamptz`); the day is `shelter_date(start_date)` on every read | **Yes**: every public figure, the death cascade and "adopted this month" would re-read | nothing today. Needs the zone locked after records exist, or the day frozen into a column first |
| Vet visit time (`clinic_visits.appointment_date`) | moment; day taken on read | Yes (which day a visit is listed under) | as above |
| Photo `taken_at`, upload times, `received_at` of deliveries, `created_at` | moment; day taken on read (`assign_pending_photo`, `receive_invoice`, reports) | Yes | as above |
| Receipt and delivery days written by the app as `T12:00:00+07:00` | a moment fixed at **noon Thai** | The moment never moves, but noon Thai is 00:00 or 23:00 the *next/previous* day in New York or Sydney, so it would read as the wrong day | write such a day as a DATE, or as noon in the shelter's own zone |
| Imported placements stamped `00:00+07` (retired AppSheet import) | moment at midnight Thai | Yes, and first of all: midnight Thai is the evening before anywhere west | already noted by `scripts/fix-panda-placements.mjs`; a migration must treat these specially |

The safest rule for t1: **no shelter has its zone changed once it has any of the moment-kind records** unless the change comes with a measured list of what would move.

## I. Proof on dev (item 14: five of the riskiest, run in `begin read only … rollback`)

| # | Question | Result |
|---|---|---|
| P1 | Does the session's zone move `shelter_today()`? Session set to `Pacific/Kiritimati`, then asked | `shelter_time_zone()` = `Asia/Bangkok`; `current_date` = **2026-12-21** (follows the session); `shelter_today()` = **2026-12-20**. The helper ignores the session, `current_date` does not. |
| P2 | 01:00 Thai on 21 Dec (= 18:00Z on the 20th), session UTC: what do the two defaults say? | `current_date` = **2026-12-20**, `shelter_today()` = **2026-12-21**. A bill defaulted at that moment takes the wrong day (F1). |
| P3 | One instant, 18:00Z on 20 Dec: which day for each shelter? | Bangkok **21**, New York **20**, Sydney **21** |
| P5 | The fixed UTC jobs, as the local clock (02:00Z / 20:00Z / 21:00Z) | Bangkok 09:00 / 03:00 / 04:00 (next day for the last two); New York 21:00 the evening before / 15:00 / 16:00; Sydney 13:00 / 07:00 next day / 08:00 next day |
| P6 | Length of a day across daylight saving | New York 8 Mar 2026: **23 hours**. Sydney 5 Apr 2026: **25 hours**. Bangkok: 24. |
| P8 | The worked examples below: the instant, its Thai clock and its Thai day | NY 20:00 on 21 Dec = 01:00Z on 22 Dec = **Thai 08:00 on 22 Dec**; Sydney 02:00 on 22 Dec = 15:00Z on 21 Dec = **Thai 22:00 on 21 Dec**; a New York visit at 10:00 on 22 Dec = **Thai 22:00 on 22 Dec** |

(P4 and P7 in the first run were poorly framed and are not relied on; P7 only confirmed that `vaccination_due` and
`blood_test_next_due` each contain `CURRENT_DATE` once.)

**Worked examples, in plain words (items 6):**

- **Which DAY a record belongs to.** A New York shelter saves a dose at **8:00 pm on Monday 21 December**. In Thailand that moment is
  8:00 am on Tuesday 22nd. Anything that takes the day from the stored moment files it under **Tuesday**: the day's dose list,
  the "given today" tick, the monthly count. A Sydney shelter saves something at **2:00 am on Tuesday 22nd**. In Thailand it is
  10:00 pm on Monday 21st: filed under **Monday**. The person sees the right time and the wrong day.
- **A RULE that refuses a save.** The visit and prescription rules (0172) refuse a visit "in the future" by comparing the visit's
  Thai day with the Thai today. A New York shelter at **11:30 pm on 21 December** (Thai 11:30 am on the 22nd) booking a visit for
  **10:00 am on the 22nd** (Thai 10:00 pm on the 22nd, still the 22nd) is **accepted though it is tomorrow**. The rule compares two Thai days, so it can only be too LENIENT for a shelter west of Thailand and never refuses a real past
  visit anywhere (a past instant never has a later Thai day than the Thai today). What it cannot do is protect the future: for a
  New York shelter it lets through a visit up to a calendar day ahead for part of every evening. (Not proven against the live trigger, which needs a
  write; the reasoning is on the two comparisons shown in P8.)

## J. Jobs that run once a day for every shelter at one Thai hour

`worker/index.mjs` runs on a `*/15` cron and decides **by UTC hour**: **02:00-02:14Z** `merch-supplier-emails` and
`holding-daily-notice`; **20:00Z** `report-photo-retention`; **21:00Z** `staged-orphan-sweep`. In Thailand those are 09:00, 03:00
and 04:00. For a New York shelter the daily e-mails go out at **9 pm the evening before** and the sweeps at 3 pm and 4 pm,
in business hours; for Sydney the e-mails go at 1 pm and the sweeps at 7 am and 8 am. The **retention and sweep jobs are
harmless at any hour** (they act on age, not on a day). The **two e-mails are the only ones with a "morning" meaning**, and
the day they report on (`holding-daily-notice`'s "today") is not verified here. `pg_cron` runs three nightly purges at
03:17/03:29/03:41 UTC, all by age or `retain_until`; harmless. The `shelter-health-counts` daily job is being added by a
sibling stream and is only mentioned here; **it should be written to pick each shelter's own morning** from the start.

## K. Recommended order of work (one stream each; at most one with a migration)

| Batch | Work | Migration? | What proves it |
|---|---|---|---|
| **1 (smallest, worth having alone)** | **App: one door.** Route the 18 hard-coded app places (section D) through `format.ts` helpers, add `zonedMoment(day, hour)` for the noon-and-midnight strings, make `dateParts()` use `SHELTER_TIME_ZONE`, delete `SHELTER_OFFSET_MS`. **No change for Thailand.** | **no** | existing tests plus new ones run under `TZ=UTC`, `America/New_York`, `Australia/Sydney` with SHELTER_TIME_ZONE set to each, all passing; `rg "\+07:00"` in non-test `src` finds none |
| **2** | **SQL: fix F1 and route the literals.** Replace `current_date` in the 2 defaults, `save_bill`, `remit_bills`, `bill_payees`, `purge_donation_tax_ids`, the 2 views, and `Bangkok` in 3 functions and `records_awaiting_document` with the helper. One migration, additive, behaviour identical in Thailand except that the 00:00-07:00 fault goes. | **yes (the one)** | a `begin; … rollback;` harness (like `check-shelter-today.mjs`) run with `TimeZone` = UTC at 01:00 Thai: each now returns the Thai day. `check-shelter-dates.mjs` extended |
| **3** | **`#regst` t1 and the SQL read it.** The setting; `shelter_time_zone()` reads it (stable, not immutable); backfill Bangkok. Depends on 2 so there is a single path to change. | **yes, so it waits for 2 to merge** (`#regst` t1's own migration; do not queue beside batch 2) | harness runs the same moments for a New York and a Sydney test shelter and compares with section I |
| **4** | **App reads the setting; the daily jobs follow.** `SHELTER_TIME_ZONE` per request; browser "today" from the page, not the phone; worker picks each shelter's local hour for the two e-mails and `shelter-health-counts`. | no | driven-browser proof on a second-shelter login (`dev-signin --shelter`) for a New York shelter; the section I examples as tests |
| **5 (optional)** | Scripts and loaders take the zone as an argument; the two guards learn the setting. | no | the guards pass |

Do **not** let batch 3 allow a shelter's zone to be edited casually (section A, item 4). Moment-kind records (section H)
need a decision before the first shelter is created outside Thailand: either the zone is fixed once it has records, or a
migration freezes deaths and adoptions into a `date` column first (its own story, **not** filed here until Lutan chooses; see tasks).

## L. Step-zero result

No time-zone report existed (`docs/decisions/` has only the 2026-11-23 shelter-dates note, about `since:` tags). The gap is
still there. The item's count (48 places, 30 files, 11 migrations) is out of date: it is now 93 lines in 49 files.
That count mixes tests, scripts, fixtures and 24 migration files that restate the same few functions; the live list above is
27 + 13 database objects and 18 app files. `#regst` can hold the work (no new story filed).
