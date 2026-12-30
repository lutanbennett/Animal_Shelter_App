# The check that a press shows feedback (#prsfb t3, 2026-12-30)

`scripts/check-press-feedback.mjs`, part of `npm run lint`, so in `gates.mjs` and in CI's `check` job. **Blocking**: it is a
text match with no database and no timing, so a red is always real.

- **It flags every `router.push` / `router.replace` (and `window.location` moves), not only those in a press handler.**
  t2 suggested the narrower rule. Telling a press from a save by reading code means guessing (a push after `await`, inside
  a `run()` callback, inside a debounce), and a wrong guess passes silently. A counted list with a reason cannot.
  The cost: a new move that is neither a press nor after a save adds one line to `ALLOWED_MOVES`.
- **It also flags a plain `<a>` to an app page.** `next/link` outside the shared Link was already refused by eslint; this was
  the other way round it. Links to route handlers (downloads, exports) pass.
- **Fixed rather than listed:** explorer filters and chart, project folder search (both now `usePressNav`, which gained
  `replace`), and the animal report status chips (now the shared Link).
- **Listed, not fixed:** a few moves that are not presses, and the plain links on the platform console and product pages.
- **Not covered:** `<form method="get">` filter buttons (19 forms). A native submit has no shared piece to point at yet.
- **Settled the same day (Lutan: "Yes after save as well"):** a move after a save goes through `useMoveAfterSave()`
  (`src/components/MoveAfterSave.tsx`), which shows a spinner at the top of the screen until the page arrives. It lives in
  the root layout because the button that saved, or its pop-up, is often gone by then. The 29 files that did this left the
  allow list, so a new `router.push` after a save now fails lint.
