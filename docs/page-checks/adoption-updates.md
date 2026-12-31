# Page check: /residents/[id]/adoption-updates and .../[updateId]/edit (pgchk.t12)

Checked 2026-12-31 on `claude/pgchk-updates` (main at 25a5d97ea). Screenshots: `.local/page-checks/adoption-updates/`
(not in the repository). Sizing: `next dev` on this PC, dev database, made-up fixture resident with 14 updates.
The add page (`.../new`) uses the same form as edit and was not measured on its own.

## Sizing
| | 375 phone | 768 iPad upright | 1024 iPad sideways | 1440 PC |
|---|---|---|---|---|
| Sideways scroll, list, English / Thai | none / none | none / none | none / none | none / none |
| Sideways scroll, edit, English / Thai | **85 px** / **47 px** | none / none | none / none | none / Thai not loaded (dev timed out) |
| Buttons under 44 px (shared components) | none | none | none | n/a |
| Seen by eye | see 1, 2, 3 | usable | usable | |

The phone overflow is the "Came in by" switch: six choices in one row. The photo filter chips ("Not posted yet / Posted / All")
are 26 px high at every touch size.

## Card gating
| Control | Activity its action asks | View residents | Adoption news |
|---|---|---|---|
| Add update, Edit / add photos | `resident.adoption_news` | not drawn | drawn |
| Delete an update | `resident.adoption_news`, and for its photos `photos.resident_manage` | not drawn | **drawn, then refused** on an update with a photo |
| Approve photos (edit panel) | `photos.approve` | page is 404 | not drawn ("Waiting for someone who can approve") |
| Approve the words (edit panel) | `text.approve` | page is 404 | read in code (`canApproveText`); words already approved on the example |
| Save | `resident.adoption_news` | page is 404 | drawn |
| Select photos, posted filter | gallery, `photos.resident_manage` for marking | no photos listed | filter and select drawn |

- **Fault, pressed on dev:** with only the Adoption news card, Delete on an update with a photo ends in "Something went wrong" with a
  reference. `delete_resident_photo` (0152) asks `photos.resident_manage`; the card does not give it. Nothing was deleted.
- **Fault:** with only View residents the list says "No updates yet. When the adopter sends news or photos, add it here" for a resident with
  14 updates. The database hides them from that login, and there is no Add button.

## Labels and both languages
No English left in the Thai views apart from typed data. "Choose Files / No file chosen" on the edit page is the browser's own wording
and stays in the browser's language.

## Timings
Site: **test** (`test.lannacare.org`). Card: `adoption_news`. Rounds: 3. **Taken while builds were running on this PC** (CPU 39%, six
build or gate processes), so treat as inflated. Measured by a throwaway script, not `time-pages.mjs`, which takes address patterns only.

| Load | first byte | first paint | usable (median / worst) | jump | HTML KB / all KB |
|---|---|---|---|---|---|
| list (14 updates, 13 pictures) | 3957 | 4388 | 11760 / 15804 | 0 | 123 / 931 |
| edit | 3188 | 3356 | 4888 / 8004 | 0 | 46 / 914 |

Times in milliseconds. First byte swung from 1.5 to 7 s between rounds. 8 of the list's 13 pictures had not finished when the page was
counted as usable.

## Feel
- Something useful straight away: heading and content arrive together with the first byte.
- Page jumps: no (layout shift 0).
- A press responds: Delete opens its question at once; Save says "Saving..." (read in code, not timed).

## Sizing and speed suggestions
1. Phone: let the "Came in by" choices wrap onto two rows.
2. Make the photo filter chips 44 px on touch screens.
3. The list repeats the three photo filter chips and "Select photos" under every update, even with one photo, so a phone page is about
   7,500 px tall for 14 updates.

## What Lutan said about the UI
2026-12-31. Shown to him on: phone / iPad / PC. Asked first what he would change.
| Point | Raised by | His answer | Added to #pgfix as |
|---|---|---|---|
| Unsure what the colours mean; too many words, simplify | Lutan | (his opening point) | — |
| "Public on the website" should not be red, which reads as bad or a warning. List: one status label (green on website, orange waiting, grey private), how it arrived as a grey line | Stream, after his point | Agreed | t4, t6 |
| Edit page: plain "Show on website" box, "Only tick if the adopter has agreed", green when ticked; red warning and tags gone | Stream | Agreed | t6 |
| Edit page words cut: no paragraph under the title or under "Sent by" and photos; "Private note"; "Words for the website"; "First name on website (optional)"; "All photos on this update will show."; website panel one status line with its Approve button; "#" hint kept | Stream | Agreed | t7 |
| List: remove the posted filter and "Select photos" under each update; the Photos page has them (read in code: it loads every photo of the resident, adopter ones included) | Stream | Agreed | t5 |
| Delete on an update with photos fails for the Adoption news card. A: the card may delete the update with its photos (database change); B: hide Delete | Stream | **A** | t9 |
| A View residents login is told "No updates yet" for a resident that has some. A: they read the updates, no buttons (database change); B: hide the section | Stream | **A** | t10 |
| Bills pages are quite red too | Lutan | Noticed there as well; to be confirmed on the list he is shown | t12 |

He was shown the full list of nine on 2026-12-31 and said "Yes, file them". Filed as `#pgfix` t4 to t12; t8 (phone "Came in by" wrap) and t11
(Photos page filter buttons) are sizing fixes that were listed to him but not discussed.
