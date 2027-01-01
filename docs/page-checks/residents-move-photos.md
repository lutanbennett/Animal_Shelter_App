# Page check: /residents/[id]/move and /residents/[id]/photos (pgchk.t19)

Checked 2027-01-01 at 7e6319161. Screenshots: `.local/page-checks/residents-move-photos/` (not in the repository). Sizing: `next dev`
on this PC, dev database. Step zero: neither page had a result file.

## Sizing
`check-phone-width.mjs` (Admin, English and Thai, seeded long names) at 375, 768, 1024 and 1440: no sideways scroll, no shared-component
button under 44 px on a touch width. Its seeded resident has no photos, so the gallery and photo viewer were also loaded by hand with a
resident that has some. Controls outside the shared components (measured in a desktop browser, so classes were read for touch behaviour):

| Control | 375 phone | iPad (768, 1024) |
|---|---|---|
| Photo viewer close (X) | 44 | **32** (`md:h-8 md:w-8`) |
| Move page Cancel link | **38** | **38** |
| Calendar button beside a date | **36** | **36** |
| Zone and enclosure lists, date box | **41** | **38** |
| Filter chips | 44 | 44 on touch screens |

Seen by eye: both pages fit at every width. A long resident name takes four to five lines of the Move heading on a phone.
Dev's photos show as blank tiles, so the pictures themselves were not judged.

## Card gating
| Control | Activity its action asks | Drawn for View residents (read only)? |
|---|---|---|
| Move form | `placement.move` | no: a sentence says which permission is needed |
| Upload box, date, folder | `photos.resident_add` | no |
| Select photos, Mark as posted | `photos.resident_manage` | no |
| Remove photo, Set as profile, Move to folder | `photos.resident_manage` (Medical: `photos.medical_add`) | no |
| Review photos to approve | `photos.approve` | no |
| Make a meme | `social.library` | no |

With the Residents card the upload, select, mark and remove controls are drawn. Medical photos are not drawn for either card.
Nothing offered to a read-only card would be refused.

## Labels and both languages
No English left in the Thai move screenshot apart from typed data. The gallery was not screenshotted in Thai with photos; the
sizing run loaded the empty gallery in Thai.

## Timings
Site: test (`test.lannacare.org`, deployed build on the dev database). Card: `residents`. Rounds: 3. Machine load: cpu 11-17%, no build.
**The test site was very slow during this run** (the residents list took 24 s and the resident page timed out at 60 s, against 3 to 4 s
on 2026-12-31), so these are not the pages' normal speed.

| Load | first byte | server done | first paint | usable (median / worst) | jump | HTML KB / all KB |
|---|---|---|---|---|---|---|
| photos | 5266 | 5267 | 5640 | 19587 / 27955 | 0 | 49 / 935 |
| move | 3852 | 3854 | 4316 | 6342 / 7035 | 0 | 63 / 908 |

## Feel
- Something useful straight away: not judged, given the slow site.
- Page jumps: no.
- A press responds: not timed. From the code, Move resident changes to "Moving…"; the gallery's chips and viewer work without the server.

## Sizing and speed suggestions
1. Photo viewer close button 44 px on iPads.
2. Move page Cancel 44 px on phone and iPads.
3. Date box, calendar button and drop-down lists 44 px on phone and iPads (shared, every page).

## What Lutan said about the UI (2027-01-01)
Shown to him: phone, iPad and PC pictures of both pages. Asked first what he would change: "They look ok".

| Point | Raised by | His answer | Added to #pgfx3 as |
|---|---|---|---|
| Photo viewer close button 44 on iPads | Claude | "yes, add it" | t5 |
| Move page Cancel 44 on phone and iPads | Claude | "yes, add that too" | t6 |
| Date box, calendar button, lists 44 on phone and iPads | Claude | "yes, add it" | t7 |

Full list shown once and filed on his "yes, file them". No speed changes.
