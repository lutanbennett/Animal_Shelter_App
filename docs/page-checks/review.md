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
pending

## Feel
pending

## Sizing and speed suggestions
1. The counts failed once on the 1024 Thai pass while two other streams were building; not reproduced since.

## What Lutan said about the UI (2026-12-30)
Shown to him on: phone / iPad / PC. Asked first what he would change: "Nothing to change". Then asked point by point.
| Point | Raised by | His answer | Built? |
|---|---|---|---|
| Gather empty queues into one "Nothing waiting" box | stream | Yes | yes |
| Say a counting error once, a dash on each line | stream | Yes | yes |
| Commas in big numbers | stream | Yes | yes |
