# 2026-12-06 — Health schedule page (#bvsch, the page half)

`/management/health-schedule`, gated on `reports.health_schedule` at read (card `view_health_schedule`). It reads
`blood_test_next_due`, `vaccination_due` and `residents.intake_date`, and nothing else. No migration. The card's `opens` now
points at the page.

## The 14-day grace is Lutan's answer, 2026-12-06
Asked whether a brand-new arrival is overdue from day one, he chose 14 days' grace. It delays when never-tested / never-given
starts counting; it does not overturn *"never tested or never had a mandatory immunisation = overdue"* (2026-12-05). The views
do not know the arrival date, so it is applied in the page (`src/lib/management/health-schedule.ts`, `isNewArrival`) from
`intake_date`: intake within the last 14 days, today counted. **Views unchanged.** The rule applies to any overdue row, not
only never-done ones, so an animal arriving with an old record is also given the 14 days.
**A new arrival is shown, not hidden**: a third group, *New arrivals (not counted overdue yet)*, directly under Overdue, with the same rows. Hiding them would lose the very animals this report exists for; a marker inside Overdue would have made the Overdue count lie.

## `has_interval = false` rows (deliverable 6)
Chosen as the planner recommended: a short group, *Needs an interval set*, shown only when non-empty, with a line saying to set
the interval on the Immunization Types page. It is a settings gap, not a medical one, so they are not called overdue. A type
never given and mandatory is still overdue by the ruling, so only given-but-no-interval rows land there.

## What `/management/purchasing` does that this does not copy
Its phone layout and `PurchasingPhone`; the period + lead-time chips (one window selector here, 7/14/30/60, default 30);
folded `<details>` of "nothing to do" rows (nothing to fold here); the stock/forecast RPCs and unit conversions; the
`stock.count` link. Print and Download CSV are copied (`PrintButton`, `CsvDownloadButton`), both shown only when the card is
held. Print hides the buttons and window chips and prints all groups for the chosen window.

## Control gating
Every control (window chips are plain links to the same read-only page; Print; CSV) asks `reports.health_schedule` read, the
page's own activity. Nothing is done at Edit. No role name anywhere.

## Found
`vaccination_due` / `blood_test_next_due` carry no arrival date; if the grace ever needs to be visible to other readers
(e.g. the dashboard) the view change is a migration (for the planner).
