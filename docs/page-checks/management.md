# Page check: /management (pgchk.t8)

Checked 2026-12-30 at 9f5e4383f. Screenshots: `.local/page-checks/management/<width>/` (not in the repository).

## Sizing
| | 375 phone | 768 iPad upright | 1024 iPad sideways | 1440 PC |
|---|---|---|---|---|
| Sideways scroll, English / Thai | none / none | none / none | none / none | none / none |
| Buttons under 44 px | none | header account menu (36) | header account menu (36) | n/a |
| Seen by eye | very long: about 4,200 px of tiles | two columns, long | three columns | three columns |

## Card gating
The only controls are tiles. Each is drawn by `hubTiles()` only if `canOpen(perms, route)` passes (Who does what:
`opensWhoDoesWhat`), and the page opens only if `opensAnyIn(perms, "management")`.

| Control | Activity its action asks | Drawn for a read-only card? |
|---|---|---|
| Each tile (a link) | the route's own rule | `view_residents` and `view_medical` alone each drew only Report explorer |

## Timings
Site: **test**. Card: `view_medical` (one tile, so a floor: not the fullest page). Rounds: 3. Machine load: cpu 15-29%
over 3 samples; **a build was seen on this PC**, so "usable" is inflated.

| Load | first byte | server done | first paint | usable (median / worst) | jump | HTML KB / all KB |
|---|---|---|---|---|---|---|
| /management | 1285 | 1287 | 1508 | 1902 / 4608 | 0 | 137 / 896 |

## Feel
- Something useful straight away: heading and tiles at first paint.
- Page jumps: none.
- A press responds: tiles are links; not measured separately.

## Sizing and speed suggestions
1. No menu links here since the six subject pages (#nvsix); only the "back" links on Campaigns, Donations, Events and
   Sterilisation drives, and possibly a home tile, lead to it. Decide whether it stays.
2. On a phone it is a very long scroll.

## What Lutan said about the UI (2026-12-30)
Shown to him on: phone / iPad / PC. Asked first what he would change.

| Point | Raised by | His answer | Built? |
|---|---|---|---|
| What would you change? | Lutan | "A lot of this will be solved by the backlog item to create hubs for various topics" | n/a |
| Remove the old page, which no menu links to | stream | No: "there is a new task to look at adding hubs similar to the resident hubs ... which should reduce the navigation substantially" (#mrhub) | no change |
