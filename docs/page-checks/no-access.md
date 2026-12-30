# Page check: /no-access (pgchk.t9)

Checked 2026-12-30 at 9f5e4383f. Screenshots: `.local/page-checks/no-access/` (not in the repository).
Two views: `-refused` (a login with cards, sent here from a page it may not open) and `-nocards` (a login
holding no cards; shown only while the public website is off, else that login goes to the public home).

## Sizing
| | 375 phone | 768 iPad upright | 1024 iPad sideways | 1440 PC |
|---|---|---|---|---|
| Sideways scroll, English / Thai | none / none | none / none | none / none | none / none |
| Buttons under 44 px | none | Home 36 (refused view) | Home 36 | n/a |
| Seen by eye | fine | fine | fine | fine |

## Card gating
| Control | Activity its action asks | Drawn for a read-only card? |
|---|---|---|
| Home (link) | `entersApp()`: any card | not drawn for a login with no cards |

## Timings
Not timed: `time-pages.mjs` reports that no card "opens" this page (it is where refusals land).

## Feel
- Something useful straight away: text only, no data loads.
- Page jumps: none seen.
- A press responds: Home link.

## Sizing and speed suggestions
1. Home button 44 px on both iPad sizes.

## What Lutan said about the UI (2026-12-30)
Shown to him on: phone / iPad / PC. Asked first what he would change: "Nothing of my own".
| Point | Raised by | His answer | Built? |
|---|---|---|---|
| Phone-size Home button on iPads | stream | Yes | yes |
| Sign out button for a login with no cards | stream | Yes | yes; pressed on dev, lands on /login |
