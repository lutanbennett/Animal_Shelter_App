# Page check: /residents/[id]/prescriptions and /residents/[id]/procedures (pgchk.t20)

Checked 2027-01-01 at d7309104d. Screenshots: `.local/page-checks/prescriptions-procedures/<width>/` (not in the repository). Sizing:
`next dev` on this PC, dev database, the sizing tool's own throwaway Admin (it draws every control), one dev resident with current and
expired prescriptions and one with ten procedures. Step zero: neither page had a result file.

## Sizing
| | 375 phone | 768 iPad upright | 1024 iPad sideways | 1440 PC |
|---|---|---|---|---|
| Sideways scroll, English / Thai | none / none | none / none | none / none | none / none |
| Buttons under 44 px | none | none | none | n/a |
| Seen by eye: prescriptions | medicine name wraps to three lines; Edit and End today on one row, Archive on a second | row buttons stack in two rows | same | same, so each row is about twice as tall as its text |
| Seen by eye: procedures | very long list, one tall card each; the remove (X) covers much of a file tile | remove (X) not visible | remove (X) not visible | remove (X) on hover only |

## Card gating
| Control | Activity its action asks | Drawn for `view_medical` (reads only)? |
|---|---|---|
| Add prescription, Edit, End today | `medical.prescriptions` edit | not drawn |
| Archive, restore | the archive permission for a prescription | not drawn |
| Log procedure, Attach files, remove a file | `medical.procedures` edit | not drawn |
| Record chip / change chip | `resident.microchip` | not drawn (the "No microchip recorded" line shows) |

A login holding only `view_residents` is sent to the "no access" page on both addresses (checked 2027-01-02), so it is offered nothing.

## Labels and both languages
- Nothing English left in Thai among the fixed words. Medicine and procedure type names are the shelter's own data.

## Timings
Site: **test** (`test.lannacare.org`, deployed build on the dev database), after the release. Card: `medical_records`. Rounds: 3, each
load in a fresh browser with its cache off (a scratch script: `time-pages.mjs` does not time `[id]` sub-pages). Machine load: cpu
11-73% before each load, no build.

| Load | first byte | server done | first paint | usable (median / worst) | jump | HTML KB / all KB |
|---|---|---|---|---|---|---|
| prescriptions | 2890 | 2893 | 3192 | 3657 / 3763 | 0 | 161 / 961 |
| procedures | 2997 | 2999 | 3240 | 3816 / 5759 | 0 | 172 / 960 |

The one 5.8 s load of Procedures was all server time (first byte 5.1 s).

## Feel
- Something useful straight away: nothing until about 3.1 to 3.3 s, then the whole page; 3.7 to 3.8 s to usable.
- Page jumps: no.
- A press responds: not pressed (a save would change the shared dev record).

## Sizing and speed suggestions
1. Procedures: a file cannot be removed on an iPad. The X is hidden from 768 px up and shows only on mouse hover (`ProcedureList.tsx`).
2. Prescriptions: put Edit, End today and Archive on one row.
3. Procedures: a procedure cannot be edited or archived once logged (no control and no action found for either).

## What Lutan said about the UI
Shown to him (2027-01-01): phone, upright iPad and PC pictures of both pages. Asked first what he would change.

| Point | Raised by | His answer | Added to #pgfx4 as |
|---|---|---|---|
| Procedures page: take off the "Record chip" line (the chip is still recorded from the resident page, the log-procedure form and the clinic visit) | Lutan | "Get rid of record chip" | approved: t1 |
| Both pages: less empty space, on phone and laptop | Lutan | "there seems to be a lot of empty space both on mobile and laptop" | approved: t2 and t3 |
| Procedures: compact rows (name and date on one line, where it was done and any note under it, file and attach button beside) | Claude, answering his empty-space point | "yes, that's about right" (to a sketch) | approved: t2 |
| Prescriptions: compact rows (dose and dates under the medicine, the three buttons on one line beside them) | Claude, answering his empty-space point | "Yes that's right" (to a sketch) | approved: t3 |
| Procedures: the remove button on a file shows on iPads too (today only a mouse hover reveals it there) | Claude | "yes, fix it" | approved: t4 |
| Procedures: a logged procedure can be edited and archived, like a prescription (may need a migration) | Claude | "Both" | approved: t5 |

He said "Yes, file them" to the full list of five on 2027-01-01. Filed 2027-01-02, after the release, as tasks t1 to t5 on #pgfx4: (1) the Record chip line, (2) compact procedure rows, (3) compact prescription rows, (4) remove a file on iPad, (5) edit and archive procedures (its own task; likely needs a migration).
