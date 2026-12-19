# The backlog page carries no prose, and that was chosen with the cost in view

**2026-12-19.** `scripts/gen-backlog.mjs` no longer renders an item's prose or
its tasks' notes. The page now carries the short name, the state chip, the full
title and the task lines, and nothing else.

## What was asked, and what was declined

Lutan: *"Ok can we remove the prose from the page ?"*

He was offered three shapes and the first of them kept everything:

1. **Keep it, load it on a tap** — a small index.html with the prose beside it as
   a fetched file. Nothing lost, page small. More to build.
2. **Gone from the page entirely** — *"To read why an item exists you come to me
   or read the file."*
3. **Bodies out, task notes stay.**

**He chose 2, with that cost written in the option he picked.** He then confirmed
what it does not mean: *"To confirm it still sits in the backlog, just not on the
page"*. It does. `docs/backlog.md` and `docs/backlog-tasks.json` are the record
and keep every word; the page is only a view of them.

**So do not re-add the prose behind a tap because it seems a shame.** Option 1
was in front of him and he did not take it.

## The title was the trap

The summary row shows the **short name** from `docs/backlog-names.json`, not the
title. The full title lived only inside the second `<details>` fold, next to the
prose — so deleting that fold as asked would have taken the title off the page
too, leaving rows that read `#bbase · Base data before the bills upload` and
nothing else.

The title moved up into the item body instead. **An item with no short name
already has its title in the summary, so it is not repeated.**

## What it was worth

Measured on the same 80 open stories, either side of the change:

| | Before | After |
|---|---|---|
| Characters | 972,671 | 190,940 |
| DOM nodes | 10,515 | 3,500 |

80% off. **The weight was never the finished items** — the page has always
rendered only the open stories, which Lutan confirmed is correct and which was
verified by sampling finished ids (absent) against open ids (present). It was the
open stories themselves: 574,599 characters of item prose plus 436,480 of task
notes, 12,800 per story.

## What this does NOT fix, and was not expected to

**`#pgiph`, the page refusing to open on Lutan's iPhone.** The Claude iOS app
answers *"This browser isn't supported — Couldn't open this artifact"*, drawing
the artifact's title bar and never starting the page. That is a capability check
on the browser, not a reaction to the file, so a lighter page is not the remedy
and nobody should read a still-broken phone as this change having failed.

## What is left, and it is not the generator

The items are still a million characters wherever they are read — by Lutan in the
file, by a stream picking one up, by whoever grooms next. That is `#stbig` t2
(fold the narrative that piled up on small stories: `#bbase` carries 65,384
characters above **3 open tasks of 39**) and t3 (split the three that are really
epics: `#blimp` 16 open of 52, `#z04wr` 9 of 13, `#nodoc` 9 of 45, against a
median of 2).

**Do not "fix" those by hiding more text in the generator.** It would leave the
items exactly as unreadable and only make the page lighter again.
