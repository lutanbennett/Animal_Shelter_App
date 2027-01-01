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
Not taken yet: a production release was deploying.

## What Lutan said about the UI
Not yet asked.
