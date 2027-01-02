# Page check: /blood-tests/new and /clinic-visits/[id] (pgchk.t23)

Checked 2027-01-02 at dca6877e1. Screenshots: `.local/page-checks/blood-tests-new-clinic-visit/` (not in the repository). Sizing:
`next dev` on this PC, dev database.

## Sizing
| | 375 phone | 768 iPad upright | 1024 iPad sideways | 1440 PC |
|---|---|---|---|---|
| Sideways scroll, English / Thai (both pages) | none / none | none / none | none / none | none / none |
| Buttons under 44 px | none | visit: report "Remove" 96x16 | visit: report "Remove" 96x16 | n/a |
| Seen by eye: blood test | fits; very long (15 CBC rows of four boxes) | fits | fits | form held to a narrow column, half the screen empty |
| Seen by eye: visit | fits; the actions sit at the very bottom | fits | fits | fits |

Tool note: `check-phone-width.mjs` seeds a clinic visit (`{visit}`) on a shelter other than `DEV_SHELTER_ID`, so the visit page came
back **404 at every width**. It was re-run on a dev visit of the right shelter (a completed visit with one report PDF, nothing recorded).
For the planner: the seed's shelter is worth a look.

## Card gating
Each card alone, on that dev visit.

| Control | Activity its action asks | `view_medical` (read) | `medical_records` | `medical_triage` |
|---|---|---|---|---|
| Blood test page itself | `medical.blood_tests` edit | no access | opens | opens |
| Visit: Add a bill | `bills.all` | not drawn | not drawn | not drawn |
| Visit: report Remove, Add another page | `medical.visits` edit | not drawn | drawn | drawn |
| Visit: Add prescription from this report | `medical.prescriptions` edit (and visit started) | not drawn | drawn | not drawn |
| Visit: Edit | `medical.visits` edit | not drawn | drawn | drawn |
| Visit: Log blood test / weight / procedure / Add prescription | each page's own activity, edit | not drawn | all four | blood test, procedure |

Nothing offered would be refused. Found, not fixed: the four "Log …" links are drawn only inside `medical.visits` edit, so a card
holding `medical.blood_tests` edit but not visit edit is not offered Log blood test here, though the page would open for it. It hides
more than needed; it offers nothing that would be refused.

## Timings
Site: **test** (`test.lannacare.org`, deployed build on the dev database). Card: `medical_records`. Rounds: 3, each in a fresh browser,
cache off. Machine load: CPU 3-18% (the `time-pages.mjs` line read "cpu 17-18% over 2 samples; build seen on this PC during run: no").
`time-pages.mjs` could not open either address ("none of the chosen logins opens it"), so a scratch script loaded them directly, as in
`residents-weight-new.md`.

| Load | first byte | server done | first paint | usable (median / worst) | jump | HTML KB |
|---|---|---|---|---|---|---|
| blood test (new) | 5917 | 5920 | 6332 | 7342 / 9509 | not measured | 169 |
| visit (one report) | 3848 | 3852 | 4140 | 7512 / 7828 | not measured | 154 |

An earlier single round gave 3180 / 3632 / 4631 (blood) and 2568 / 2848 / 5118 (visit): the test site's first byte swings by seconds.

## Feel
- Something useful straight away: no. Nothing is on screen for 3 to 6 seconds, all of it waiting on the server's first byte.
- Page jumps: not seen in the screenshots.
- A press responds: not pressed.

## Sizing and speed suggestions
1. Visit page, iPad: the doctor's report "Remove" link is 16 px high; make it a full 44 px tap target on touch screens.
2. Both pages wait 3 to 6 s for the server before anything shows. The visit page runs about a dozen queries, several one after another
   (report pages, held pages, documents, then files); a slow server is the likely cause. Worth measuring on production before any fix.

## What Lutan said about the UI
Shown to him (2027-01-02): phone, iPad and PC pictures of both pages. Asked first what he would change.

| Point | Raised by | His answer | Filed as |
|---|---|---|---|
| Both pages, anything he would change | Lutan | "No change" | none |
| Visit: report "Remove" link full tap size on phones and iPads, PC unchanged | Claude | "Yes" | #pgfx5 t1 |
| Visit: "What you can do" buttons moved up under the visit details | Claude | "Yes" | #pgfx5 t2 |
| Blood test: drop the "For <animal>" line, the back link already names it | Claude | "Yes" | #pgfx5 t3 |

He said "yes" to the full list of three (2027-01-02). Filed on a new item, `#pgfx5` (Build plan 41 page changes), t1 to t3, the same day.
Speed suggestion 2 (slow first byte) was not put to him as a change: it needs measuring on production first, so nothing was filed for it.
