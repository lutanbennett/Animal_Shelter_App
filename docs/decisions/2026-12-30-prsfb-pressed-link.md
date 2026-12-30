# The pressed state lives in the shared Link (#prsfb t1, 2026-12-30)

- `src/components/Link.tsx` puts `LinkPending` inside every link, so no page asks for it and a new one cannot forget.
  The per-place calls (chips, tiles, pinned pages, What is waiting) are gone.
- The marker is `[data-link-pending]`; the look is CSS in `globals.css`. It is absolutely placed in the link's top right
  corner, so nothing moves. `#prsfb` t2 (table rows, map areas, drop-downs) can draw the same marker itself.
- A card whose link is stretched over it (`after:inset-0`) is left unpositioned, so the whole card lights up.
- "A link inside a sentence" is judged at the press: laid out `inline` and with words beside it in the same parent.
  Such a link gets the highlight only. Menu rows, buttons, cards and back links are never `inline`.
- No delay before showing: the ask was that a press shows straight away.

## t2: moves made by code (2026-12-30)

- A press that moves by code calls `usePressNav().go(href, key)` instead of `router.push`. Draw it with `data-pressed` on
  what was pressed and `<PressedMark />` (the same spinner as a link's). The looks are in `globals.css`.
- Switched: the residents list row (pressed away from the name), the phone sort drop-down, the home-screen drop-down,
  and a zone on the facility map that has no plan of its own. A zone with a plan changes the drawing at once, on the
  same page, so it needs nothing.
- An SVG shape cannot hold the HTML spinner: the map draws its own (`data-link-pending-shape`) above the zone's name.
- Not reached: the explorer chart and controls, the project folder grid and search, the jump after a save, GET form
  filter buttons, and plain `<a>` links.
- For t3's check: a `router.push` or `router.replace` written inside a press handler (`onClick`, `onChange`, `onPick`,
  `onSelect`, `onKeyDown`, or a function one of them calls) is the fault. A push that follows a save is not a press and
  would be on an allow list. The explorer and the project folder pages are today's known hits.
