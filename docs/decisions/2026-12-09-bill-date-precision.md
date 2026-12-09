# Bill date precision, schema half (`#bdate`, migration 0511)

## Choice: nullable `bill_date` + a separate `bill_period`, NOT a representative date

`general_bills` and `utility_bills` gain `date_precision` (`day|month|year|none`) and `bill_period` (date). `bill_date` becomes
nullable and holds a date **only when precision is `day`**. A month-only bill keeps the first of the month in `bill_period`; a year-only
bill keeps 1 January. A check constraint ties the three columns together (day: date set; month/year: date null, period on the first
of the month / 1 January; none: both null), so no row can contradict itself.

**Why not the 1st of the month in `bill_date`.** The item's own test: can a reader get an invented day without being told? With a
representative date, yes: any query reading `bill_date` alone returns "1 June" for a bill that only says June, which is the fault the
item exists to remove. Here a reader of `bill_date` alone gets null, never a false day. **What this costs:** every reader of `bill_date`
must cope with null. A null cannot be read as a date by accident, so a missed reader fails visibly, which is why it was preferred.

## Details asked for by the brief

- **Values:** day, month, year, none. The shelter's one `24/11` (day and month, no year) cannot be held and degrades to `none`; its
  text goes in `note`. 77 "not legible" are `none`, 33 `month`, 6 `year`.
- **Defaults:** existing rows become `day` (all have a known day; `bill_date` untouched). New rows also default to `day` and `bill_date`
  keeps `default current_date`, so old code behaves exactly as before. That default is how a wrong date could get in unchosen, so the
  app half must send `date_precision` explicitly on every insert and never rely on either default.
- **Scope:** only the two tables. `maintenance_bills` and `stock_deliveries` are already nullable (null = not typed) and no month/year
  need is evidenced; out of scope.
- **Views `0317`/`0321`:** not rewritten, and they still work: `bill_date date` in the returns-table accepts null. Established by
  reading both: they filter `x.d >= p_from and x.d <= p_to`, so an undated bill is silently **left out** of any dated report. No such row
  exists yet, so nothing is wrong today, but the app half must fix this before the history load.
- **Proof:** `supabase/harness/0511_bill_date_precision_harness.sql` (existing rows day-precise, month/year/none rows written, none
  row has no date, mid-month period / month with a date / day without a date / year off 1 January all refused). It sends no jwt
  claims, so it proves the data shape and nothing about who may read these rows.

## Handed forward to the app half

1. The expense report (`0317`/`0321`) must say how many bills are undated or less precise than the period, never drop them silently.
2. Every `src/` reader of `bill_date` (eleven files, listed in the brief) must handle null; the form needs "I cannot read the date"; the
   import must accept month-only (`YYYY-MM`), year-only and blank.
3. Question: should a month-only bill count in that month's total? Recommendation: yes, flagged as "month only"; year-only and none
   shown in an "undated" line.
