# Page check: /residents/[id]/rehome and /residents/[id]/rehome/return (pgchk.t21)

Checked 2027-01-01 at d7309104d. Screenshots: `.local/page-checks/residents-rehome/` (not in the repository). Sizing
and card checks: `next dev` on this PC, dev database, fixture residents, headless Chrome (touch at 375, 768 and 1024).
Step zero: no result file existed for these pages.

## Sizing
| | 375 phone | 768 iPad upright | 1024 iPad sideways | 1440 PC |
|---|---|---|---|---|
| Sideways scroll, English / Thai | none / none | none / none | none / none | none / none |
| Controls under 44 px | Foster and Adopt choice (36), invite tick box (13), Back link (20) | the same, notes box (38) | as 768 | n/a |
| Seen by eye | fine | Thai rehome heading: ID code in its own column, broken over two lines | fine | fine |

The return page has no choice buttons or tick box; only its Back link (and the notes box on the iPad) is under 44 px.
The return page's current-location card says who the resident is with twice.

## Card gating
| Control | Activity its action asks | View residents only |
|---|---|---|
| Foster / adopt form (save, add a carer, invite) | `placement.rehome` | not drawn, says why |
| Return to shelter form | `placement.rehome` | not drawn, says why |

The Residents card draws both forms. Nothing offered that would be refused (the invite goes with the same save).

## Timings
Waiting: a release is deploying, so no timings are taken yet.

## Feel
Waiting, with the timings.

## Sizing and speed suggestions
1. Make the Foster / Adopt choice 44 px on touch screens.
2. Keep the ID code with the name in the heading.
3. Say who the resident is with once on the return page.

## What Lutan said about the UI (2027-01-01)
Shown to him on: phone / iPad / PC. Asked first what he would change.

| Point | Raised by | His answer | Added to #pgfx4 as |
|---|---|---|---|
| Anything of his own | asked | "Nothing" | none |
| Return page: the smaller line says only "Since <date>", not the carer again | Claude | "Yes" | waiting for the release |
| Foster and Adopt choice as tall as other buttons on phone and iPad; PC unchanged | Claude | "Yes" | waiting for the release |
| Heading: the ID code follows the name and stays in one piece (iPad upright, Thai) | Claude | "Yes" | waiting for the release |

His yes to filing exactly these three: "Yes" (2027-01-01).
