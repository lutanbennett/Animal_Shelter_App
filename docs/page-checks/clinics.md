# Page check: /clinics and /clinics/[id] (pgchk.t25)

Checked 2027-01-02 at dca6877e1. Screenshots: `.local/page-checks/clinics/` (not in the repository). The list page
from `check-phone-width.mjs` (`<width>-admin-<en|th>-_clinics.png`); the detail page, which that tool skips (its
clinic seed still writes the retired `clinics` table), from a driven script against a dev clinic
(`<width>-admin-<en|th>-_clinics_id.png`). Dev's made-up records only.

## Sizing
### /clinics
| | 375 phone | 768 iPad upright | 1024 iPad sideways | 1440 PC |
|---|---|---|---|---|
| Sideways scroll, English / Thai | none / none | none / none | none / none | none / none |
| Buttons under 44 px | none | none | none | n/a |
| Seen by eye | one card per row; "Last visit" date wraps to two lines in its box | fine | fine | three per row; long names cut with … |

### /clinics/[id]
| | 375 phone | 768 iPad upright | 1024 iPad sideways | 1440 PC |
|---|---|---|---|---|
| Sideways scroll, English / Thai | none / none | none / none | none / none | none / none |
| Buttons under 44 px | jump links on the tiles (20 px) | Back link 20 px, filter pills Visits/Spend 30 px, Manage doctors 38 px | as 768, plus period buttons 32 px, Book 36 px, Edit details 38 px | n/a |
| Seen by eye | "All time" period button clipped at the right edge; tiles lose their titles (Procedures, Blood tests, Prescriptions read only "0 Logged against this clinic's visits") | fine | fine | fine |

Both widths: the scheduled-visit row shows a broken resident photo with its alt text spilling out ("Dev Portal").
Possibly a dev artefact (the photo's Drive file is not reachable from dev), but the alt text overflowing the box is not.

## Card gating
| Control | Activity its action asks | Drawn for a read-only card (`view_medical`)? |
|---|---|---|
| /clinics: Edit clinic details in Management | `clinics.list` edit (`/management/clinics`) | no |
| /clinics/[id]: Book a vet appointment | `visit.book` | no |
| /clinics/[id]: Edit clinic details in Management | `clinics.list` edit | no |
| /clinics/[id]: Manage the doctor list | `clinics.doctors` | no |
| /clinics/[id]: Edit on a scheduled visit | `medical.visits` edit | no |
| /clinics/[id]: Open on a visit, resident links | `medical.visits` read | yes (correct: it reads) |

Every control matches its action's own check. Nothing found ungated.

## Timings
Site: test (test.lannacare.org, dev database). Card: `medical_triage` (opens both pages, draws Book and Edit).
Rounds: 3 (first round dropped as cold). Machine load: `cpu 6-27% over 3 samples; build seen on this PC during run: no`.

| Load | first byte | server done | first paint | usable (median / worst) | jump | HTML KB / all KB |
|---|---|---|---|---|---|---|
| /clinics | 3507 | 3509 | 3712 | 4123 / 16488 | 0 | 49 / 897 |
| /clinics/[id] | 1257 | 1259 | 1536 | 3479 / 14413 | 0 | 51 / 907 |

Two earlier runs of /clinics gave medians of 12925 and 4980 ms. Nearly all of it is first byte, i.e. the server.
Dev holds few visits, so this is a floor.

## Feel
- Something useful straight away: no; nothing paints until the server has finished (first paint follows first byte).
- Page jumps: none measured (jump 0).
- A press responds: not measured this round (the driven press script did not report); recorded as not measured.

## Sizing and speed suggestions
1. /clinics loads every clinic visit there has ever been (`allRowsResult` over `clinic_visits`) to count them per clinic, so it
   grows with the history. Count per clinic in the database (a view or RPC) instead; biggest speed win, matters more on production.
2. /clinics/[id] at 375: the period picker's "All time" is clipped; let it wrap or scroll.
3. /clinics/[id] at 375: keep the tile titles (Visits, Procedures, Blood tests, Prescriptions…) on a phone.
4. Touch sizes on /clinics/[id] at 768-1024: period buttons, Visits/Spend pills, Book, Edit, Manage doctors and Back under 44 px.
5. Broken resident photo in the scheduled row: keep the alt text inside the box / show the placeholder.

## What Lutan said about the UI (2027-01-02)
Shown to him on: phone / iPad / PC (list and detail, English). Asked first what he would change: "Nothing, show yours".
| Point | Raised by | His answer | Added to #pgfix as |
|---|---|---|---|
| Count visits in the database on /clinics | Claude (speed) | yes | #pgfx5 t4 (needs a migration) |
| "All time" clipped in the period picker on phones | Claude | yes | #pgfx5 t5 |
| Keep tile titles on phones | Claude | yes | #pgfx5 t6 |
| Touch sizes under 44 px on iPads and phones | Claude | yes | #pgfx5 t7 |
| Broken photo spills its alt text | Claude | yes | #pgfx5 t8 |
| Anything else | Lutan | no change | - |
