# A financial year from the shelter's country (#ainav t6)

- `countries.fy_start_month` (0629, 1-12, default 1) holds the month a financial year begins; `shelter_fy_start_month()` reads it for the caller's shelter, 1 where no country row answers. A separate function, so `shelter_region()`'s columns and order are untouched.
- **TH = 1.** The shelter's bookkeeping year is the calendar year; the government's October fiscal year is not the shelter's. Re-set it on the platform country row if the shelter's books say otherwise. **AU = 7.**
- `fy=<year>` is the year the financial year STARTS in (AU `fy=2026` is 1 Jul 2026 to 30 Jun 2027). Explicit `from`/`to` win over `fy`. Range is on the gift's received date (`donations.received_on`), the same date the donations page filters on.
- The queue keeps oldest-first order and is capped at 500 with a note to narrow the dates (the page has no "show more" pattern). No range: unchanged.
- `src/lib/review/queues.ts` is unchanged: its `href` still opens the queue; the range rides on the URL.
- The navigator and catalogue (#ainav t5) are not built here.
