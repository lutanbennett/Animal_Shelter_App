# Menu recurring-jobs number and Admin Home (#pgown t7, t8), 2026-12-31

## Admin Home (t8, done)
- The assistant box is drawn at once; its lists are fetched when it is first focused or pressed (the action the header's
  slide-over already uses). A sentence sent before they arrive is shown as pending and run when they do.
- Getting started reads only the required steps' facts, since only those are drawn. Settings, Set up your shelter still reads all.
- The Drive check still runs once per visit (the broken-Drive notice needs it), and once, not twice.

## Menu number (t7, partly done)
The number must be exact: it sits beside My tasks and is added to other counts, so "has any due" will not do.
An exact count is rule dates minus dates with an outcome, by team. No stored table holds that and PostgREST cannot
subtract one from the other, so a count query needs a SQL function: a migration, which this batch excludes. Counting
rows with head requests was rejected: orphaned outcomes after a rule change could make the badge one short.
Done without it: the count reads only rows that have an outcome, three columns, skips the jobs waited on, and the menu
and Home share one count per request. **The two-year date list and outcome history are still read.**

## Figures
Dev server, admin login on dev, one fixture daily job with 41 dates and 35 outcomes, same data before and after. Calls
and bytes are Supabase and Google responses seen by a fetch wrapper in the server, over one page load and 12 seconds
after it. Not timings. Machine load 23% before the first run, 79% after the last.

| Page | Calls before | after | Bytes before | after | Occurrence bytes before | after |
|---|---|---|---|---|---|---|
| `/home` (Admin) | 91 | 65 | 500,190 | 355,590 | 23,991 | 10,131 |
| `/my` | 61 | 61 | 378,946 | 365,068 | 31,990 | 18,130 |
| `/bills` (menu) | 213 | 247 | 474,715 | 482,507 | 23,991 | 10,131 |

`/bills` calls rose because more waiting cards' pictures were on dev for the later run (other streams share it); its
recurring-job reads are the only ones this change touches. The badge read 7 before and after. Admin Home's text was
identical. Assistant reads on load: 0; after using the box: 5, and "where is Test 2" was answered.

## Seen, not fixed
The menu's queries appear three times per page load on dev (a `POST /home` follows the `GET`). Not established why.
