# The file browser is navigation and read only, permanently

**Lutan, 2026-12-19**, closing `#fbrow`:

> *"we will never allow drop and drag, delete etc through the file browser dialogue window.
> It is purely navigation and read only"*

## The rule

The Files page (`src/app/management/files/page.tsx`), and **any file dialogue or browser
built later**, may navigate and display. It may not act on a file.

Forbidden, in the browser and in any file-picking dialogue:

- drag and drop
- delete
- move
- rename
- multi-select for the purpose of acting on a selection

Files are changed through the record they hang off — a resident, a maintenance job, a
project, a blood test, a procedure — exactly as they always have been. That is the single
path, and it is where the card checks already live.

## Why this is written down rather than left as a closed backlog item

`#fbrow` is ticked, and nobody reads a closed item. The failure this guards against is not
somebody deciding to add drag and drop — it is somebody getting it **by default**. A file
list component that offers a draggable, selectable, deletable grid is the normal shape of
that component, and switching those on is a one-line change that looks like polish.

So: **a stream that meets this must not add any of them**, however small the change looks
and however freely the library offers them. Stage 3 of `#fbrow` — the "Drive gestures"
(multi-select, move, rename, drag and drop) — was the design's own next step, and it is
ruled out, not deferred.

Reopening this needs Lutan to say so himself.

## What it does not say

- It does not restrict **reading**. Opening, previewing, downloading and linking to a file
  are navigation, and they stay.
- It does not change any existing upload path. Adding a file through the record it belongs
  to is unaffected.
- It is not a security control and does not replace one. The card and shelter rules on
  `file_index` and on every source table are exactly as they were
  (`docs/decisions/2026-12-08-files-flat-view.md`, `#fbrow` stages 1 and 2).
