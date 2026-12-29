# Page check: /home/group/[id] (pgchk.t6)

Checked 2026-12-29 at 998cd7ae7. Screenshots: `.local/page-checks/hub/` (not in the repository). Sizing and card checks:
`next dev` on this PC, dev database. Both real groups on dev are empty, so a temporary group holding seven cards was made for
a disposable login, then removed.

## Sizing
| | 375 phone | 768 iPad upright | 1024 iPad sideways | 1440 PC |
|---|---|---|---|---|
| Sideways scroll, English / Thai | none / none | none / none | none / none | none / none |
| Buttons under 44 px | none on the page | header language 36 px | header buttons 36 px | n/a |
| Seen by eye | two columns, clear | three across | four across | four across |

## Card gating
| Control | Activity its action asks | Drawn for a read-only card? |
|---|---|---|
| Tiles (links) | each page's own rule (`cardTilesFor`) | only the group's cards the login holds; View residents is folded into View medical |
| Back to home | none | yes |

## Timings
Site: test (dev database). Login: the seven-card test login (a group needs several cards). Rounds: 3. **Builds were running on this PC** (CPU 62%).

| Load | first byte | server done | first paint | usable (median / worst) | jump | HTML KB / all KB |
|---|---|---|---|---|---|---|
| group page | 4022 | 4024 | 4276 | 5282 / 5974 | 0 | 148 / 904 |

## Feel
- Something useful straight away: not until about 4 s on the test site.
- Page jumps: no.
- A press responds: the picture had changed at 150 ms (probably only the pressed tile's highlight, not checked); next page after 0.8 s.

## Sizing and speed suggestions
1. The server takes 3 to 5 s to start answering; worth a look with other pages, on a quiet PC first.

## What Lutan said about the UI (2026-12-29)
Shown to him on: phone / iPad / PC. Asked first what he would change.
| Point | Raised by | His answer | Built? |
|---|---|---|---|
| Anything he would change | asked first | "Nothing" | n/a |

