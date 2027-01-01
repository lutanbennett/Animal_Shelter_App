# Page check: /residents/[id]/diet and /residents/[id]/edit (pgchk.t16)

Checked 2027-01-01 at cca7eb34b. Screenshots: `.local/page-checks/residents-diet-edit/` (not in the repository). Sizing: `next dev` on
this PC, dev database, Admin login (it draws every control). `real-*` screenshots are a dev resident with a current diet; the others are
the sizing tool's seeded resident with a long name and no diet. Step zero: neither page had a result file.

## Sizing
| | 375 phone | 768 iPad upright | 1024 iPad sideways | 1440 PC |
|---|---|---|---|---|
| Sideways scroll, English / Thai | none / none | none / none | none / none | none / none |
| Buttons under 44 px (shared components) | none | none | none | n/a |
| Seen by eye: diet | fits; dates wrap to three lines beside the diet name | fits | fits | fits |
| Seen by eye: edit | one very long column, Save only at the very bottom | fits | fits | fits |

## Card gating
| Control | Activity its action asks | `view_medical` / `view_residents` (read only) | Edit card |
|---|---|---|---|
| Diet page itself | `medical.diet` read | `view_medical` opens it; `view_residents` and `residents` get "no access" | |
| Add diet, edit, end today | `medical.diet` edit | not drawn | `medical_records`: drawn |
| Edit form: change picture, save, cancel | `resident.record` edit | not drawn (a "not authorised" line instead) | `residents`: drawn |
| Approve photos | `photos.approve` | not drawn ("waiting for someone who can approve") | not drawn for `residents` |
| Approve / keep private the words | `text.approve` | not drawn | not drawn for `residents` |

Nothing offered would be refused. The edit address opens for a read-only card and shows only the website panel and the not-authorised line.

## Labels and both languages
- Thai view: the second-language fields read "(Thai)" and "(Lao)" in English (shared `LabelInputs`).
- Both languages: the Size field is marked required with a red star, and the hint under it starts "Optional."

## Timings
Site: **test** (`test.lannacare.org`, deployed build on the dev database). Cards: `residents` (edit), `medical_records` (diet). Rounds: 3.
Machine load: cpu 12-21% before each load, no build. `time-pages.mjs` does not time these two addresses ("none of the chosen logins opens
it"), so a scratch script loaded each directly, each round in a fresh browser.

| Load | first byte | server done | first paint | usable (median / worst) | jump | HTML KB / all KB |
|---|---|---|---|---|---|---|
| edit | 2525 | 2528 | 2752 | 4272 / 4804 | 0 | 79 / 937 |
| diet | 2163 | 2165 | 2380 | 3436 / 3667 | 0 | 144 / 941 |

## Feel
- Something useful straight away: nothing until about 2.4 to 2.8 s, then the whole page; 3.4 to 4.3 s to usable.
- Page jumps: no.
- A press responds: not pressed (a save would change the shared dev record).

## Sizing and speed suggestions
1. Size hint: drop "Optional." (the field is required).
2. Thai view: translate "(Thai)" and "(Lao)" in the second-language field labels.

## What Lutan said about the UI
Shown to him (2027-01-01): phone, upright iPad and PC pictures of both pages. Asked first what he would change.

| Point | Raised by | His answer | Added to #pgfix as |
|---|---|---|---|
| Edit page is very long: shrink it with accordions or buttons; e.g. location as text with a button that opens the zone and enclosure choices | Lutan | his request | #pgfx2 the list, t1 to t4 |
| Edit page, Size: the helper text says "Optional" but the field is marked required (the New resident form shares the text, and does not require size) | Lutan | "Keep it required and remove the optional text" (Edit only; New resident keeps it optional) | #pgfx2 t8 |
| Edit page: move the "Ready for adoption" tick to the top of the page (our reading: in the "Put this on the website" box, replacing its "tick below" line; still saved with the form) | Lutan | "Move ready for adoption to the top of the page" | #pgfx2 t5 |
| Edit page: the "Put this on the website" heading misleads: "nothing there puts the resident on the website, only the ready for adoption flag". Checked in the database rule: the flag (or a running, approved appeal) is needed AND the words must be approved; an unapproved profile photo is not shown. So the box's approvals do matter, but the heading and order do not say what does what | Lutan | "I think that should only appear after the resident is ticked" (our reading: the Ready for adoption tick sits alone at the top; the website box with its approvals shows only once it is ticked. To settle when built: a running appeal can also list a resident without the tick) | #pgfx2 t5 (by showing the box only once ticked; no rename filed) |
| The same resident website section on the fundraiser form and anywhere else a resident can be published from | Lutan | "we would also need that same section on the fundraiser form and anywhere else the resident can be published from". Found: the fundraiser (campaign) form, which today has a box for the appeal's own words only, not the resident's; and the New resident form, which has the Ready for adoption tick (approvals need the record saved first) | #pgfx2 t6 |
| Edit page: Adoption, and Bio & background, fold into sections that start closed, on every screen size | Claude | "Start closed" | #pgfx2 t2 |
| Edit page: Thai and Lao versions of fields behind an "Other languages" button (button shows when one is filled) | Claude | "Tuck them behind the button" | #pgfx2 t3 |
| Every form with second-language fields: draw only the languages the shelter has set for the app or the public website. Today the shared `LabelInputs` draws every language the code knows (`labelLocales`), although the settings exist (`shelters.app_languages`, `website_languages`) | Lutan | "the language fields should only be the languages that are set for the site (public and app)" | #pgfx2 t7 |
| Edit page: Save button pinned to the bottom of the screen | Claude | "Yes, pin it" | #pgfx2 t4 |
| Show location as text with a Change button (his example) | Lutan | in the list he said yes to | #pgfx2 t1 |
| Thai view: translate (Thai) and (Lao) in field labels | Claude | yes, in the full list | #pgfx2 t9 |
| Diet page | Lutan | "No change" | none |


He said "Yes, file them" to the full list of nine on 2027-01-01. #pgfix was already built and closed, so they are on #pgfx2 (new item).
