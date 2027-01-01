# Page check: /residents/[id]/deceased and /residents/[id]/deceased/undo (pgchk.t15)

Checked 2027-01-01 at cca7eb34b. Screenshots: `.local/page-checks/residents-deceased/` (not in the repository). Sizing and card
checks: `next dev` on this PC, dev database, fixture residents. Step zero: no result file existed for these pages.

## Sizing
| | 375 phone | 768 iPad upright | 1024 iPad sideways | 1440 PC |
|---|---|---|---|---|
| Sideways scroll, English / Thai | none / none | none / none | none / none | none / none |
| Buttons under 44 px | undo Cancel (38), calendar (36) | see note | see note | n/a |
| Seen by eye | confirm window's buttons stick out, 2 | name and ID split into columns in Thai | fine | fine |

Note: the iPad sizes were measured with a mouse pointer, so the shared buttons read 36-38 px; on a touch screen their
`pointer-coarse` rule makes them 44. The undo page's Cancel is a plain link, not the shared one, and stays 38 px on a phone.

## Card gating
| Control | Activity its action asks | View residents only |
|---|---|---|
| Record death form | `placement.death` | not drawn, says why |
| Withdraw death form | `placement.death_withdraw` | not drawn, says why |
| Banner: Refresh / Retry archive | `placement.death` | not drawn |
| Banner: Withdraw this death | `placement.death_withdraw` | not drawn |
| Banner: Summary PDF, Offline index, Archive files | none (read) | drawn, correct |

Manage medical draws Record death and Refresh archive, not Withdraw. Withdraw death draws the undo form and its link, not
Record death. Nothing offered that would be refused.

## Timings
Site: **test** (`test.lannacare.org`, deployed build on the dev database). No build running, PC at 12-17%.
The timing tool could not reach the two pages through links, so they were loaded by address (3 rounds, throwaway one-card logins).

| Load | Card | first byte | server done | first paint | usable (first / later) | jump | HTML KB / all KB |
|---|---|---|---|---|---|---|---|
| record a death | `medical_records` | 1449 | 1451 | 1704 | 7321 / 2347 | 0 | 143 / 923 first |
| withdraw a death | `withdraw_death` | 1141 | 1142 | 1324 | 4648 / 1977 | 0 | 38 / 901 first |

Times in milliseconds; byte, done and paint are the median of three. The first load of each login is the cold one.

## Feel
- Something useful straight away: yes, form and heading arrive together at 1.3 to 1.7 s once warm.
- Page jumps: no (layout shift 0).
- A press responds: Record death and Withdraw death open their confirm window at once.

## Sizing and speed suggestions
1. Phone: in the confirm window the two buttons do not fit side by side; Cancel sticks out of the window on the left
   (off the screen on the withdraw one). It is the shared confirm window, so any long button label does this.
2. iPad upright, Thai: the ID code in the heading is squeezed into its own column and breaks over two lines.
3. Phone: make the undo page's Cancel 44 px, and the same kind of button as on the record page.

## What Lutan said about the UI
Not yet asked.
