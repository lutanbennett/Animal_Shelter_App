# Page check: /residents/[id]/hospital and /residents/[id]/hospital/return (pgchk.t17)

Checked 2027-01-01 at 7e6319161. Screenshots: `.local/page-checks/residents-hospital/` (not in the repository). Sizing: `next dev` on this PC,
dev database, Admin login. Step zero: no result file existed.

The sizing tool's seeded "hospital" resident is not in the Hospital enclosure, so the app does not treat it as hospitalised: its return-form
screenshots show only the "isn't in hospital" message. The real forms are in the `made-up/` folder (two made-up dev residents, removed afterwards).

## Sizing
| | 375 phone | 768 iPad upright | 1024 iPad sideways | 1440 PC |
|---|---|---|---|---|
| Sideways scroll, English / Thai | none / none | none / none | none / none | none / none |
| Shared-component buttons under 44 px | none | none | none | n/a |
| Seen by eye: send | fits; a long name makes a four-line heading | fits | fits | fits |
| Seen by eye: return | fits, one long column | fits | fits | fits |

Not measured by the 44 px tool (they are not shared components), measured by hand: the Cancel link is 38 px beside a 44 px save button, the
calendar button 36 px, the date box about 40 px.

## Card gating
| Control | Activity its action asks | `view_residents` / `view_medical` (read only) | `medical_records` |
|---|---|---|---|
| Send to hospital form (date, notes, save) | `placement.hospital` | not drawn, a "you can't" line instead | drawn |
| Return form (zone, enclosure, date, notes, save) | `placement.hospital` | not drawn, a "you can't" line instead | drawn |
| Link to either page on the resident's own page | `placement.hospital` | not drawn | drawn |

Nothing offered would be refused. The tag box in the notes asks the same activity.

## Labels and both languages
Both languages read fully in the screenshots; no English left in the Thai view of these two pages (the made-up names aside).

## Timings
Site: **test** (`test.lannacare.org`, on the dev database). Card: `medical_records`. Rounds: 3, cache off. Machine load: cpu 14%, no build.

| Load | first byte | server done | first paint | usable (median / worst) | jump | HTML KB / all KB |
|---|---|---|---|---|---|---|
| send | 3923 | 3925 | 4284 | 5647 / 11354 | 0 | 143 / 942 |
| return | 2845 | 2847 | 3292 | 4417 / 5897 | 0 | 164 / 947 |

The three timing columns before "usable" are medians.

## Feel
- Something useful straight away: nothing for 2 to 4 seconds (once 9), then the whole page.
- Page jumps: no.
- A press responds: yes. At 150 ms the button reads "Sending..." / "Returning..." and is disabled. Pressed once each on made-up residents:
  the resident's page appeared 3.7 s after a return and 12 s after a send (one reading each). A return to a full enclosure asks first.

## Sizing and speed suggestions
1. Make Cancel and the calendar button 44 px on touch screens (both forms; Cancel is shared with other forms).

## What Lutan said about the UI (2027-01-01)
Shown to him on: phone / iPad / PC (made-up animals). Asked first what he would change.

| Point | Raised by | His answer | Added to #pgfx3 as |
|---|---|---|---|
| Anything to change on the two screens | Claude asked | "They look ok" | none |
| Date starts filled in with today on both forms (a clinic-visit send keeps the visit's date) | Claude | "Yes, fill today" | t8 |
| Cancel and the calendar button as tall as Save on phones and iPads | Claude | "Yes, make taller" | Cancel: pages added to t6; calendar button: pages added to t7 |

He said "Yes, file them" to the full list on 2027-01-01.
