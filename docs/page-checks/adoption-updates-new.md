# Page check: /residents/[id]/adoption-updates/new (pgchk.t13)

Checked 2026-12-31 at 25a5d97ea. Screenshots: `.local/page-checks/newfiles/` (not in the repository).

## Sizing
| | 375 phone | 768 iPad upright | 1024 iPad sideways | 1440 PC |
|---|---|---|---|---|
| Sideways scroll, English / Thai | **85 px / 47 px** | none | none | none |
| Buttons under 44 px (the page's own) | none | none | none | n/a |
| Seen by eye | "Came in by" row of six sticks off the right edge and drags the header short | title and resident code break into two columns; "Came in by" tall and cramped | reads well; form stops short of full width | form stops at about half width |

The header's account button is 36 px at the touch widths (a header matter, counted once across the reviews).

## Card gating
| Control | Activity its action asks | Drawn for a read-only card (view_residents)? |
|---|---|---|
| The whole form (date, sender, channel, note, files, publish box, Save) | `resident.adoption_news` | No: a "not authorised" message and the back link only |
| Back link | none (navigation) | Yes |

Holding only `adoption_news` draws the form. Nothing found wrong.

## Timings
Site: test. Card: adoption_news. Rounds: 3. 375 px wide, browser cache off. Machine load: cpu 27 %, no build of this session's running.
`time-pages.mjs` cannot open this address directly (it needs a link to the id), so a throwaway script took these.

| Load | first byte | first paint | usable | jump | all KB |
|---|---|---|---|---|---|
| Round 1 (cold) | 6471 ms | 6768 ms | 6768 ms | 0 | 934 |
| Rounds 2 and 3 | 1302 / 1364 ms | 1492 / 1540 ms | 1477 / 1537 ms | 0 | ~915 |

## Feel
- Something useful straight away: nothing until the whole page arrives (about 1.5 s warm).
- Page jumps: none measured.
- A press responds: channel buttons are local; Save not pressed.

## Sizing and speed suggestions
1. Let the "Came in by" choices wrap onto rows below the iPad-sideways width (fixes the phone scroll and the cramped iPad row).
2. Keep the resident code on its own line, or inline with the name, on iPad upright.

## What Lutan said about the UI (2026-12-31)
Shown to him: phone, iPad and PC screenshots. He asked to hear the ideas.

| Point | Raised by | His answer | Added to #pgfix as |
|---|---|---|---|
| "Came in by" does not fit a phone; do we need it? | Lutan (need), stream (fit) | "Yes remove it and programmatically tick the did this come via website flag" | t13 (database), t8 |
| Resident code splits in two on iPad upright | stream | "yes fix the heading" | t14 |

On the full list he said: "Yes file them". Item t8 replaces the two-row wrap agreed in the edit page review.
