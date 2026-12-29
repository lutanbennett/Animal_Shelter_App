# Page check: /home/[role] (pgchk.t5)

Checked 2026-12-29. Screenshots: `.local/page-checks/home/` in the main checkout (not in the repository). Sizing and card checks:
`next dev` on this PC, dev database. Timings and presses: the test site. Admin only: it shows the tiles home a role's cards draw.

## Sizing
| | 375 phone | 768 iPad upright | 1024 iPad sideways | 1440 PC |
|---|---|---|---|---|
| Sideways scroll, English / Thai | none / none | none / none | none / none | none / none |
| Buttons under 44 px | none in the page | shared header buttons 36 | shared header buttons 36 | n/a |
| Page height on dev | about 14,900 px | about 9,300 px | about 5,900 px | about 3,900 px |

**The height is dev data:** the "Open the home screen of" switch lists every role, and dev holds hundreds of throwaway test roles.
By eye at 1440 (Thai): the switch is a wall of chips above the tiles, so with many roles the tiles are far down the page.

## Card gating
| Control | Activity its action asks | Drawn for a read-only card? |
|---|---|---|
| The whole page | Admin only (`perms.isAdmin`, on the server) | refused: `view_residents`, `medical_triage` and a twelve-card login all got "You don't have access" |
| Switch chips, back link, tiles | links only | Admin only |

## Labels and both languages
"What this role can and cannot do, in words" is English in the Thai view (the code says so on purpose: the draft review).

## Timings
Site: **test**, Admin, 3 rounds, **three builds running** (CPU 27%).

| first byte | server done | first paint | usable (median / worst) | jump | HTML KB / all KB |
|---|---|---|---|---|---|
| 2334 | 2336 | 2504 | 2790 / 4525 | 0 | 377 / 914 |

## Feel
- Something useful straight away: no, about 2.5 s of nothing.
- Page jumps: no.
- A press responds: not within 150 ms; the next page after about 0.5 s.

## Suggested changes (for t125, not built)
1. Replace the row of chips with a drop-down of roles, so the tiles are at the top however many roles there are. (UI / sizing)
2. A pressed chip should show it was pressed. (speed, shared)
3. Translate or remove the English "can and cannot do" link once the draft is signed. (UI)

## Talked through with Lutan (2026-12-29)

1. Replace the row of role names with a drop-down above the tiles. Agreed. Nothing else to change.
2. His addition: "Make it very clear which role is being edited". Built as a highlighted banner naming the role, at the top with the drop-down (the page only shows a role home; it edits nothing).

Built the same day in this stream. Sizing re-run afterwards at 375, 768 and 1440 (English): no sideways scroll. Timings were not re-taken.
