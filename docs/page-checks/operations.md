# Page check: /operations (pgchk.t10)

Checked 2026-12-30 at 9f5e4383f. Screenshots: `.local/page-checks/operations-review/` (not in the repository). Sizing: `next dev` on this PC, dev database, Admin login.

## Sizing
| | 375 phone | 768 iPad upright | 1024 iPad sideways | 1440 PC |
|---|---|---|---|---|
| Sideways scroll, English / Thai | none / none | none / none | none / none | none / none |
| Buttons under 44 px | none of the shared ones | header account menu (36 px), shared | header account menu (36 px), shared | n/a |
| Seen by eye | one column, 16 tiles, long scroll | two columns, tiles equal size | | three columns, tiles equal size with space under short sentences |

## Card gating
No button or form on the page. Every tile is a link, listed only when the login's cards open that page (`hubTiles`, `src/app/operations/page.tsx`).

## Timings
pending

## Feel
pending

## Sizing and speed suggestions
1. None beyond the point below.

## What Lutan said about the UI (2026-12-30)
Shown to him on: phone / iPad / PC. Asked first what he would change: "Nothing to change". Then asked point by point.
| Point | Raised by | His answer | Built? |
|---|---|---|---|
| Phone: hide tile sentences or fold headings, as Settings does | stream | No, leave as is | no change |
