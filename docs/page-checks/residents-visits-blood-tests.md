# Page check: /residents/[id]/blood-tests and /residents/[id]/clinic-visits (pgchk.t14)

Checked 2027-01-01 at cca7eb34b. Screenshots: `.local/page-checks/bloodvisits/` (not in the repository). Sizing: `next dev` on
this PC, dev database, Admin login (it draws every control). Two dev residents: one with six visits and six tests, one with a
long blood-test history. Step zero: no result file existed for either page.

## Sizing
| | 375 phone | 768 iPad upright | 1024 iPad sideways | 1440 PC |
|---|---|---|---|---|
| Sideways scroll, English / Thai | none / none | none / none | none / none | none / none |
| Buttons under 44 px | none of the shared ones | none | none | n/a |
| Seen by eye: clinic visits | up to seven icon buttons per visit, on three rows; the visit's words squeezed into a narrow column | one button wraps to a second row | wraps as upright or fits | wide empty space between words and buttons, and one button still wraps |
| Seen by eye: blood tests | "Results over time" shows about one date column and part of the next; a long history is a very long page | fits | fits | fits |

## Card gating
| Control | Activity its action asks | Drawn for View medical (read only)? |
|---|---|---|
| Book clinic visit | `visit.book` | no |
| Edit visit, retry calendar | `medical.visits` edit | no (retry not shown on past visits) |
| Log blood test (top and on a visit), attach file, remove file, correct result | `medical.blood_tests` edit | no |
| Add prescription, log or edit weight, log procedure | `medical.prescriptions`, `medical.weight`, `medical.procedures` edit | no |
| Send to hospital | `placement.hospital` | no |
| Archive / restore visit | `medical.archive` | no |
| Record chip | `resident.microchip` | no |
| Back link, open visit, open a file | none (navigation) | yes, correct |

Nothing offered to a read-only card would be refused.

## Labels and both languages
In Thai, the blood test type names ("Blood Chemistry Panel", "CBC (Complete Blood Count)") stay in English on the dev data.
One value line is labelled `white_cells` (an internal key) in both languages: the value has no printed name to fall back to.
"White cells (total)" appears twice in "Results over time" (two units).

## Timings
Site: test (`test.lannacare.org`, deployed build on the dev database). Card: `medical_records`. Rounds: 3. Machine load:
cpu 7-22%, no build. `time-pages.mjs` cannot open these two addresses (the coverage check does not list a resident's tabs),
so they were timed with a throwaway script, cache off, at 375 wide.

| Load | first byte | server done | first paint | usable (median / worst) | jump | HTML KB / all KB |
|---|---|---|---|---|---|---|
| clinic visits (6) | 2083 | 2084 | 2244 | 3504 / 5995 | 0 | 219 / 945 |
| blood tests (6) | 1505 | 1506 | 1788 | 5089 / 7045 | 0 | 153 / 944 |
| blood tests (long history) | 3919 | 3920 | 4080 | 8684 / 9006 | 0 | 215 / 947 |

Times in milliseconds; first byte, server done and first paint are medians too. Dev holds less data than production.

## Feel
- Something useful straight away: 1.5 to 4 s to first paint; the long blood-test history is the slowest.
- Page jumps: no.
- A press responds: opening a visit changed the picture within 150 ms (3 of 3); the visit arrived after 1.8 to 2.9 s.

## Sizing and speed suggestions
1. Phone: "Results over time" shows about one date column; narrow the first column.
2. A long blood-test history takes about 9 seconds to settle; load each test's values and files when it is opened.

## What Lutan said about the UI
Shown to him: phone / upright iPad / PC pictures of both pages (2027-01-01). Lutan led the clinic visits points; on blood tests he
said "It is very confusing with too many results showing". The full list of seven was shown to him once: "yes, file all seven".
Filed on `#pgfx2` as t10 to t16 (t10 Records, t11 Actions, t12 Attach document, t13 its database change, t14 blood tests closed,
t15 phone columns, t16 speed). The numbered icons row below was replaced by the single Records button.

| Point | Raised by | His answer | Added to #pgfx2 as |
|---|---|---|---|
| Clinic visits: one **Attach document** button on each visit row, which knows the animal and visit; you say what the file is now, and it reads the file once the AI machine runs | Lutan | agreed | t12 |
| Clinic visits: a drop-down **Actions** list on each row in place of the icon buttons; picking one opens its form as a pop-up | Lutan | agreed | t11 |
| The list also offers adding a blood test, procedure and so on with no attachment, as a placeholder | Lutan | "we can have" them | t11 |
| Blood tests: everything closed to start. "Results over time" behind an accordion; each test one line (date, name, how many values are out of range in red, paperclip if there is a file), opening to its values, files and Attach files | Lutan asked; the line contents proposed by Claude | "Yes, everything closed to start" | t14 |
| Clinic visits: each row shows what is already recorded as icons with a number on them; pressing one shows those blood tests, procedures and so on | Claude asked about showing it; icons with numbers are Lutan's | "Yes, we need icons with numbers on the that are clickable to see the particular tests / procedure record" | (replaced) |
| Clinic visits: one **Records** button (with a count) in place of an icon per kind, opening a pop-up of everything recorded at that visit, plus a line of words on the row saying what is there | Lutan suggested one button | "Yes go with the single button, maybe just some text like you suggested showing what's there as well" (replaces the numbered icons above) | t10 |
