# Page check: /residents/[id]/weight and /residents/new (pgchk.t22)

Checked 2027-01-01 at d7309104d. Screenshots: `.local/page-checks/residents-weight-new/` (not in the repository). Sizing:
`next dev` on this PC, dev database.

## Sizing
| | 375 phone | 768 iPad upright | 1024 iPad sideways | 1440 PC |
|---|---|---|---|---|
| Sideways scroll, English / Thai (both pages) | none / none | none / none | none / none | none / none |
| Buttons under 44 px (shared components) | none | none | none | n/a |
| Step pills on New resident (bare buttons) | 44x44 | 36 high | 36 high | n/a |
| Seen by eye: weight | fits | fits | fits | fits; each reading takes a tall row |
| Seen by eye: new | fits; Next stays pinned | fits | fits | fits |

## Card gating
Each card alone, on a dev resident with four readings.

| Card | Weight page | New resident | Controls drawn |
|---|---|---|---|
| `medical_records` (edit) | opens | no access | Log weight, edit and archive on each reading |
| `view_medical` (read) | opens | no access | none (back link only) |
| `residents` | no access | opens | the intake form |
| `record_weight` | no access | no access | none |

Nothing offered would be refused on these logins.

## Timings
Site: **test** (`test.lannacare.org`, deployed build on the dev database), taken 2027-01-02 after the release finished. Rounds: 3.
Machine load: the run's line read "cpu 18-100% over 4 samples; build seen on this PC during run: no"; 33% just after the weight loads.

| Load | first byte | server done | first paint | usable (median / worst) | jump | HTML KB / all KB |
|---|---|---|---|---|---|---|
| weight (`medical_records`, 4 readings) | 2375 | 2376 | 2724 | 4122 / 5278 | 0 | 158 / 940 |
| new (`residents`) | 1254 | 1256 | 1508 | 1887 / 1898 | 0 | 106 / 914 |

`new` came from `time-pages.mjs`. It did not time the weight page ("none of the chosen logins opens it"), so a scratch script loaded it
directly, each round in a fresh browser; `/residents` and the hub timed in the same run are not this check's pages.

## Feel
- Something useful straight away: new resident at about 1.5 s; weight not until about 2.7 s, then the whole page.
- Page jumps: no.
- A press responds: not pressed.

## Speed suggestions
None filed.

## What Lutan said about the UI
Shown to him (2027-01-01): phone, iPad and PC pictures of both pages. Asked first what he would change.

| Point | Raised by | His answer | Filed as |
|---|---|---|---|
| Weight: the "where it was from" line on each reading (the "via the assistant" note; typed notes stay) | Lutan | "Only the via assistant" | #pgfx4 t6 |
| Weight, phone: "Since first reading" wraps to two lines; shorten the wording (proposed: "Since first") | Lutan | "can we reduce it via change of wording to single line" | #pgfx4 t7 |
| New resident | Lutan | "No changes" | none |
| Weight list: edit and archive on the same line as each weight and date | Claude | "Yes" | #pgfx4 t8 |
| New resident, iPad: step buttons full tap size (44), PC unchanged | Claude | "Yes" | #pgfx4 t9 |

He said "Yes" to the full list of four (2027-01-01). Filed on `#pgfx4` (t6 to t9) on 2027-01-02: (1) weight page, hide the "via the assistant" line, typed notes stay; (2) "Since first reading" to "Since first"; (3) weight edit and archive on the reading's line; (4) New resident step buttons 44 on iPad. Pictures: `phone-weight.png`, `ipad-new-step1.png`.
