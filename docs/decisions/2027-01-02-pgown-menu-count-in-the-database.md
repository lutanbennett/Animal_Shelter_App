# Menu recurring-jobs number counted in the database (#pgown t7), 2027-01-02

Follows `2026-12-31-pgown-menu-and-admin-home.md`, which left the two-year date list and the outcome history still read
on every page with the menu, because counting without them needed a SQL function.

## What changed
- `0692_my_urgent_recurring_count.sql` adds `my_urgent_recurring_count(p_today date)`, returning the reader's recurring
  jobs due today or overdue. It is the same rule set as `openOccurrences()`: active jobs whose usual team holds the
  reader or with a cover row for them in the last 731 days; look-back from the earliest `overdue_from`, floored at
  today − 730; a rule date (from `recurring_job_dates()`, the one evaluator) with no outcome, on or after the job's
  `overdue_from`, whose team (cover team if the date has one, else the usual team) holds the reader.
- `countMyUrgentRecurring()` now makes that one call. The menu (`NavPane`), the Home tiles (`loadUrgentCounts`) and
  `/my` (through the menu) all reach it through `countUrgentRecurringOnce`, still once per request.
- The count-only switches added on 2026-12-31 (`countOnly`, `outcomesOnly` in `recurring-jobs/queries.ts`) had no other
  caller and were removed; `/my`'s list and Management read the full rows as before.

## Why these choices
- **security invoker, no card call inside.** The function reads only through the caller's own row rules on
  `recurring_jobs` and its child tables, which carry the shelter scoping and the cards, exactly as the app's reads did.
  `check-hard-coded-security.mjs` requires a card or Admin call only of `security definer`. The reader is `auth.uid()`;
  there is no user parameter, so nobody can count for someone else.
- **`search_path = public`, not `''`.** `recurring_job_dates()` names `recurring_jobs` unqualified and inherits the
  caller's path; with `''` it fails.
- **`p_today` is passed in**, as `todayIso()` (Thai date) already was, rather than computed from the database clock (UTC).
- **A refused call shows 0**, as the old count did (it discarded its error).

## Proof, dev, 2027-01-02
A temporary line logged both counts on every menu render (removed before commit). Dev fixtures (disposable): three
new `ZZ pgown …` jobs (weekly Monday; fortnightly Wed/Fri; monthly day 1 from 2025), plus the existing daily fixture;
the disposable logins assigned in different mixes; a cover handing a daily date to the `my_tasks` login alone, a cover
handing a Monday date of an Admin-only job to it, a `done` and a `skipped` outcome.

| Login | old | new |
|---|---|---|
| admin | 105 | 105 |
| exactly `my_tasks` | 75 | 75 |
| exactly `recurring_jobs` | 75 | 75 |
| exactly `who_does_what` (no recurring card, no jobs) | 0 | 0 |

Each equal on all four renders (`/home`, `/my`, twice each); before the fixtures, all four were 0 = 0.

## Timings, same renders, the count alone (server side, ms)
| Login | new | old |
|---|---|---|
| admin | 340, 162, 791, 323 | 1074, 515, 1337, 511 |
| `my_tasks` | 180, 257, 200, 151 | 682, 1560, 474, 1023 |
| `recurring_jobs` | 180, 250, 206, 157 | 636, 1181, 578, 890 |
| `who_does_what` | 150, 225, 175, 214 | 205, 136, 150, 165 |

Measured back to back in the same render (new first), so both saw the same load. Machine CPU load 66% before the run
and 44% after (sibling streams were building). With jobs to count, the new call is roughly 2–5× faster and its cost no
longer grows with the look-back; with none, both are one round trip and equal within noise.
