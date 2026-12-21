# Do the long kennel tag names still fail at 6 mm? (#qr3dp t4)

**Answer: yes, three of the eight still print below 6 mm. Five do not.**

Measured 2026-12-21 with `scripts/kennel-tags.mjs` (outlined Noto Sans Thai Regular, code width 65 mm, short code 29x29 modules at 2.24 mm),
dev database, the same layout function the tags use (`outlineName`). Names are left out because the repo is public; codes only.

| Code | Printed height | Short of 6 mm |
| --- | --- | --- |
| E30 | 4.15 mm | 1.85 mm |
| E51 | 4.74 mm | 1.26 mm |
| E60 | 5.63 mm | 0.37 mm |
| E19 | 6.01 mm | fits (just) |
| E9, E42, E45, E48 | 6.84 mm | fit |

The earlier "eight" were a dev-run list from before names changed; E9, E42, E45, E48 and E19 now fit.

**Why the short code did not help:** the name sits on its own line above the rule and is limited by the plate's width (84 mm
between 8 mm margins), not by the code. Code width only changes the vertical space below the rule. So Lutan's point (a short
id leaves room) is true of the code but the name's room is sideways.

**Options (task added to #qr3dp, buildable):** (1) print the three on two lines at 6 mm or more (recommended: keeps the full name);
(2) cut the side margins from 8 to 4 mm, which helps E60 only (6.0 mm) and not E30/E51; (3) shorten E30, E51, E60 in the app.
Artwork unchanged. Dev names are not necessarily production's; re-run `kennel-tags.mjs --env production` before acting.
