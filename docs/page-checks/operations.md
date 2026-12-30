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
Site: **test** (`test.lannacare.org`, deployed build on dev's database, before this PR). Card: `review_hub`. Rounds: 3.
**Taken while another stream was building** (`cpu 79-100%`, build seen: YES): first byte and server done stand; first paint and usable are inflated. Times in ms.

| Load | first byte | server done | first paint | usable (median / worst) | jump | HTML KB / all KB |
|---|---|---|---|---|---|---|
| the page | 3308 | 3314 | 3608 | 4617 / 9105 | 0 | 29 / 876 |

## Feel
- Something useful straight away: heading and tiles arrive together, about 3.6 s in the loaded run.
- Page jumps: no.
- A press responds: yes. Pressing a tile changed something within 150 ms; the next page arrived in 1.4 to 1.8 s (3 presses).

## Sizing and speed suggestions
1. None beyond the point below.

## What Lutan said about the UI (2026-12-30)
Shown to him on: phone / iPad / PC. Asked first what he would change: "Nothing to change". Then asked point by point.
| Point | Raised by | His answer | Built? |
|---|---|---|---|
| Phone: hide tile sentences or fold headings, as Settings does | stream | No, leave as is | no change |
