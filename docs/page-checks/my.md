# Page check: /my (pgchk.t9)

Checked 2026-12-30 at 9f5e4383f. Screenshots: `.local/page-checks/my/` (not in the repository).
Login for sizing: cards `my_tasks` + `do_maintenance` on dev, with made-up recurring and maintenance jobs.

## Sizing
| | 375 phone | 768 iPad upright | 1024 iPad sideways | 1440 PC |
|---|---|---|---|---|
| Sideways scroll, English / Thai | none / none | none / none | none / none | none / none |
| Buttons under 44 px | "Open the board" 20, job title links 19-39 | also Add a note / Skip / Done 36, status pills 26 | same as 768 | n/a |
| Seen by eye | fine | fine | fine | fine |

## Card gating
| Control | Activity its action asks | Drawn for a read-only card? |
|---|---|---|
| Add a note, Skip, Done | `record_recurring_job()` (own or any; `recurring.do_own` / `recurring.do_any`) | shown only for jobs on the login's own list (the loader); see note |
| Undo (Done today, recurring) | `recurring.do_own` or `recurring.do_any` | no |
| Status pills | `maintenance.progress` | no |
| Undo (Done today, maintenance) | `maintenance.progress` | no |
| Open the board (link) | maintenance section only when `maintenance.jobs` read | n/a, a link |
| Open recurring jobs (link) | `recurring.manage` | no |

## Timings
Site: test (deployed, dev data). Card: `my_tasks`. Rounds: 3. Machine load: cpu 57-80%, no build during the run.

| Load | first byte | server done | first paint | usable (median / worst) | jump | HTML KB / all KB |
|---|---|---|---|---|---|---|
| /my (no jobs for this login) | 1412 | 1413 | 1560 | 1958 / 5383 (first, cold) | 0 | 26 / 879 |

## Feel
- Something useful straight away: nothing until the server answers (byte and done arrive together).
- Page jumps: none.
- A press responds: not yet pressed.

## Sizing and speed suggestions
1. Phone-size (44 px) buttons on both iPad sizes, as agreed for the residents list ("on every page").

## What Lutan said about the UI
Not yet asked.
