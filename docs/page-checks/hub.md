# Page check: /hub/[hub] (pgchk.t6)

Checked 2026-12-29 at 998cd7ae7. Screenshots: `.local/page-checks/hub/` (not in the repository). All nine hubs, as Admin, at four
widths in English and Thai; `next dev` on this PC, dev database.

## Sizing
| | 375 phone | 768 iPad upright | 1024 iPad sideways | 1440 PC |
|---|---|---|---|---|
| Sideways scroll, English / Thai | none / none | none / none | none / none | none / none |
| Buttons under 44 px | the New mark's × (14x16) | same, header language 36 | same, header buttons 36 | n/a |
| Seen by eye | one column, long (The shelter about 1,170 px, Thai Medical about 1,590 px) | two columns | three | three |

## Card gating
| Control | Activity its action asks | Drawn for a read-only card? |
|---|---|---|
| Tiles (links) | each page's own rule (`canOpen`) | View residents on the Residents hub drew only Awaiting a document |
| New mark's × | own login's rows (`login_nav_seen`), grants nothing | every login that sees the mark |

## Timings
Site: test (dev database). Login: `medical_records`. Rounds: 3. **Builds were running on this PC** (CPU 15 to 26%).

| Load | first byte | server done | first paint | usable (median / worst) | jump | HTML KB / all KB |
|---|---|---|---|---|---|---|
| Residents hub | 3668 | 3881 | 4176 | 5170 / 8872 | 0 | 145 / 904 |
| Medical hub | 1752 | 1753 | 2024 | 3208 / 6546 | 0 | 153 / 903 |

## Feel
- Something useful straight away: 2 to 4 s on the test site.
- Page jumps: no.
- A press responds: the picture had changed at 150 ms (probably only the highlight); next page after 0.4 to 0.5 s.

## Sizing and speed suggestions
1. Make the New mark's × a 44 px target on touch screens.
2. The server takes 1.5 to 5 s to start answering.

## What Lutan said about the UI (2026-12-29)
Shown to him on: phone / iPad / PC. Asked first what he would change.
| Point | Raised by | His answer | Built? |
|---|---|---|---|
| Anything he would change | asked first | "Nothing" | n/a |
| Hide the sentence under each button on phones only | stream | Hide on phones | yes (hubs only; the older Management, Operations and Admin landings are unchanged) |
| Make the New label's cross finger-sized on phone and iPad | stream | Make it bigger | yes |


After the changes, on a 375 phone (English, Admin): The shelter went from 2169 to 1425 px tall and Medical from 2455 to 1823; no sideways scroll. The sizing table above describes the pages before.

Before this merged, another stream added the same phone rule for Settings (`compactOnPhone`), and a spinner on a pressed tile. The hubs use that rule; the press figure above was measured before the spinner.
