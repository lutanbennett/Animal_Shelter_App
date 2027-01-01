# Page check: /residents/[id]/housing and /residents/[id]/immunizations (pgchk.t18)

Checked 2027-01-01 at 7e6319161. Screenshots: `.local/page-checks/housing/` (not in the repository). Sizing: `next dev` on this
PC, dev database, Admin login (it draws every control). Step zero: no result file existed for either page.

## Sizing
| | 375 phone | 768 iPad upright | 1024 iPad sideways | 1440 PC |
|---|---|---|---|---|
| Sideways scroll, English / Thai | none / none | none / none | none / none | none / none |
| Buttons under 44 px: housing | **Move 40x44, Send to hospital 42x44, Foster / adopt 42x44** (both languages) | none | none | n/a |
| Buttons under 44 px: immunizations | none | none | none | n/a |
| Seen by eye: housing | action buttons are icons only, no words; history rows read well | fits | fits | words on the buttons; dates far from the text they belong to |
| Seen by eye: immunizations | fits | fits | fits | fits |

At 1440 the sizing tool failed to load the immunizations page on `next dev` (timeout); the screenshot pass loaded it.
A fostered row reads "<enclosure> → Fostered · Carer: <name>" under a heading that already says "Fostered".

## Card gating
| Control | Activity its action asks | Drawn for a read-only card? |
|---|---|---|
| Move enclosure | `placement.move` edit | no (View residents, View medical) |
| Send to hospital, return from hospital | `placement.hospital` edit | no |
| Foster / adopt, return to shelter | `placement.rehome` edit | no |
| Note on a closed record (deceased only) | `resident.record` or `medical.immunizations` edit | not driven (no deceased example); read from the code |
| Log immunization | `medical.immunizations` edit | no |
| Remove (archive) / restore | `medical.archive` edit | no |
| Back link, show archived | none (navigation) | yes, correct |

The View residents card does not open immunizations at all (sent to `/no-access`). Nothing offered to a read-only card would be
refused.

## Timings
Site: test (`test.lannacare.org`, deployed build on the dev database). Rounds: 3. Machine load: cpu 13-23% at the start of each
run, no build. `time-pages.mjs` cannot open a resident's tabs, so a throwaway script timed them, cache off, 375 wide.
Milliseconds, median (worst).

| Load | card | first byte | first paint | usable | jump | HTML KB / all KB |
|---|---|---|---|---|---|---|
| housing, first run | `residents` | 2585 (3468) | 2784 | 5075 (5506) | 0 | 43 / 924 |
| housing, second run | `residents` | 1456 (2246) | not kept | 2861 (3019) | 0 | as above |
| immunizations | `medical_records` | 5065 (5896) | 5252 | 6224 (7195) | 0 | 142 / 941 |

Dev holds less data than production.

## Feel
- Something useful straight away: housing about 1.5 to 3 s; immunizations about 5 s before anything shows.
- Page jumps: no.
- A press responds: "Foster / adopt" and "Log immunization" changed the screen within 150 ms (3 of 3 each); the next page arrived
  after 1.2 to 2.5 s.

## Sizing and speed suggestions
1. Phone, housing: widen the three icon-only buttons to at least 44 px (or give them words, as Log immunization has).
2. Immunizations: the server takes about 5 s before sending anything; find the slow read and speed it up.

## What Lutan said about the UI
Shown to him: phone / iPad / PC pictures of both pages (2027-01-01). Asked first what he would change.

| Point | Raised by | His answer | Added to #pgfx3 as |
|---|---|---|---|
| Immunizations: the completed (already given) ones hidden in an accordion | Lutan | "can we hide the completed ones in an accordian"; closed to start on every size, missing and next due stay on show: "Yes to the closed to start" | t1 |
| Housing on a phone: words on the three action buttons, stacked if they do not fit | Claude | "Yes" | t2 |
| Housing history, a fostered or adopted row reads "From <enclosure> · Carer" instead of "<enclosure> → Fostered" | Claude | "Yes" | t3 |
| Immunizations speed: find why nothing shows for about 5 seconds and fix it | Claude | "Yes" | t4 |

The four points were shown to him together, worded as filed: "Yes". Filed on `#pgfx3` as t1 to t4.
