# Page check: /residents/[id]/archive-files (pgchk.t13)

Checked 2026-12-31 at 25a5d97ea. Screenshots: `.local/page-checks/newfiles/` (not in the repository).

## Sizing
| | 375 phone | 768 iPad upright | 1024 iPad sideways | 1440 PC |
|---|---|---|---|---|
| Sideways scroll, English / Thai | none | none | none | none |
| Buttons under 44 px (the page's own) | no buttons; the file links are single text lines, under 44 px | same | same | n/a |
| Seen by eye | readable; file names shown with their folder path | readable | readable | readable |

## Card gating
| Control | Activity its action asks | Drawn for a read-only card (view_residents)? |
|---|---|---|
| Back link | none | Yes |
| Each file link | `/api/documents/<id>`; each file is listed only if `can_see_drive_file` says so | Yes, the files that login may open |

No control changes anything. Nothing found wrong.

## Timings
Site: test. Card: adoption_news (includes view_residents). Rounds: 3. 375 px wide, cache off. Machine load: cpu 27 %.

| Load | first byte | first paint | usable | jump | all KB |
|---|---|---|---|---|---|
| Three rounds | 3183 to 3191 ms | 3348 to 3444 ms | 3359 to 3499 ms | 0 | ~900 |

## Feel
- Something useful straight away: no, about 3.4 s with a small folder.
- Page jumps: none measured.
- A press responds: not measured.

## Sizing and speed suggestions
1. About 3 s of it is the server. The code walks the Drive folder level by level, then asks `can_see_drive_file` once per file, one after another. Ask them together.
2. Make each file row at least 44 px on touch screens.

## What Lutan said about the UI (2026-12-31)
Shown to him: phone, iPad and PC screenshots. He asked to hear the ideas.

| Point | Raised by | His answer | Added to #pgfix as |
|---|---|---|---|
| Raw folder paths as link names; "index.html" means nothing | stream | "yes, group them" | t15 |
| Back link looks different from other pages | stream | "Yes make it consistent" | t16 |
| Rows under 44 px on touch screens | stream | "Yes file them" | t17 |
| About 3.4 s to load | stream | "Yes file them" | t18 |
