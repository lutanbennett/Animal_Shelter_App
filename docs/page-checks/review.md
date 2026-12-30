# Page check: /review (pgchk.t10)

Checked 2026-12-30 at 9f5e4383f. Screenshots: `.local/page-checks/operations-review/` (not in the repository). Sizing: `next dev` on this PC, dev database, Admin login.

## Sizing
| | 375 phone | 768 iPad upright | 1024 iPad sideways | 1440 PC |
|---|---|---|---|---|
| Sideways scroll, English / Thai | none / none | none / none | none / none | none / none |
| Buttons under 44 px | none of the shared ones | header account menu (36 px), shared | header account menu (36 px), shared | n/a |
| Seen by eye | one long column; empty queues take a full tile | two columns | Thai pass: every count failed once ("could not count"), labels squeezed into narrow columns by the repeated message | three columns |

## Card gating
| Control | Activity its action asks | Drawn without the queue's card? |
|---|---|---|
| Queue line link | the queue's own rule (`partOpens`, `src/lib/review/queues.ts`) | no link, padlock and number only (the recorded exception, 2026-12-20) |
| Try again (only when a count fails) | link to this page, hub.waiting | yes, correct |

## Timings
Site: **test** (`test.lannacare.org`, deployed build on dev's database, before this PR). Card: `review_hub`. Rounds: 3.
**Taken while another stream was building** (`cpu 79-100%`, build seen: YES): first byte and server done stand; first paint and usable are inflated. Times in ms.

| Load | first byte | server done | first paint | usable (median / worst) | jump | HTML KB / all KB |
|---|---|---|---|---|---|---|
| the page | 1868 | 1869 | 2560 | 3054 / 4233 | 0 | 70 / 878 |

## Feel
- Something useful straight away: the whole hub at once, about 2.6 s.
- Page jumps: no.
- A press responds: **no**, before this PR: nothing within 150 ms, next page after 4.3 to 5.9 s. A spinner is now drawn on the pressed line (not re-timed: not deployed).

## Sizing and speed suggestions
1. The counts failed once on the 1024 Thai pass while two other streams were building; not reproduced since.
2. Slow pages behind the lines (test site, no build running, admin login, 3 loads each, median time for the whole page): Bills 7.8 s, Bills slips anchor 10.6 s, Awaiting a document 7.6 s, Translations 2.8 to 4.2 s, Triage 2.5 s, others 1.2 to 1.7 s.
3. Cause, read from the code and timed against dev's REST API: `/bills` calls `record_files_waiting` once for every card (52 calls, 2.3 to 3.9 s at six at a time) after several one-after-another reads; `records_awaiting_document` takes 2.7 to 3.0 s for 50 rows and about 4.7 s with the exact count. Both need a database change.

## What Lutan said about the UI (2026-12-30)
Shown to him on: phone / iPad / PC. Asked first what he would change: "Nothing to change". Then asked point by point.
| Point | Raised by | His answer | Built? |
|---|---|---|---|
| Gather empty queues into one "Nothing waiting" box | stream | Yes | yes |
| Say a counting error once, a dash on each line | stream | Yes | yes |
| Commas in big numbers | stream | Yes | yes |
| A spinner on a pressed queue line | stream | Yes ("there is a backlog item to add it to all clickable items, but you can add it here") | yes |
| Why does a press take 4 to 6 s? | Lutan | Investigated (above). A task for Bills and Awaiting a document: "Yes, file it" | planner to file |
