# The pressed state lives in the shared Link (#prsfb t1, 2026-12-30)

- `src/components/Link.tsx` puts `LinkPending` inside every link, so no page asks for it and a new one cannot forget.
  The per-place calls (chips, tiles, pinned pages, What is waiting) are gone.
- The marker is `[data-link-pending]`; the look is CSS in `globals.css`. It is absolutely placed in the link's top right
  corner, so nothing moves. `#prsfb` t2 (table rows, map areas, drop-downs) can draw the same marker itself.
- A card whose link is stretched over it (`after:inset-0`) is left unpositioned, so the whole card lights up.
- "A link inside a sentence" is judged at the press: laid out `inline` and with words beside it in the same parent.
  Such a link gets the highlight only. Menu rows, buttons, cards and back links are never `inline`.
- No delay before showing: the ask was that a press shows straight away.
