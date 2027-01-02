# An animal's and a project's photos page in the browser, not in the database (#phstd t5)

**Date:** 2027-01-02. **Stream:** `phstd-paging`.

## What was chosen

The animal Photos section (`PhotoGallery`) and a project's photos (`projects/[id]/PhotoSection.tsx`) draw **20 tiles a
page** with Previous and Next (`src/components/PagePager.tsx`, using `pageSlice` / `pageOfIndex` beside the queue's own
helpers in `src/lib/photos/queue-paging.ts`). The rows are still read whole; only the tiles are paged.

## Why not `.range()` like Photos to approve

- **The cost was the pictures, not the rows.** Each tile drawn is its own `/api/photos/<id>` request. Reading 144 rows
  is one small query; drawing 144 tiles is 144 requests. Drawing 20 removes that cost.
- **The filters count and filter the whole list** (Photos / Videos / All, shelter / adopters, posted / not posted, each
  chip showing its total). Paging in the database would need every filter moved to the server and a count per chip.
- **The viewer's Previous and Next walk the whole filtered list**, and turn the grid's page when they cross it, which
  needs the list in memory.
- **Check-once is unchanged:** `noteShownFiles()` is one call for the page's rows, as before, so the standard's
  "one check per page" still holds (`scripts/check-photo-standard.mjs` green).

## Smaller choices

- Changing a filter returns to page 1; a page past the end (a filter or a delete shrank the list) shows the last page.
- The page lives in the component, not the address: a saved photo re-renders the page and keeps its place, and the
  queue's per-tab address keys had no counterpart here.
- The old "Show all / Show fewer" (8 tiles, then everything) is replaced: "Show all" was exactly the draw-everything
  path this task removes.
- No arrow-key stepping in the viewer: the gallery returns early for an empty list, so a keyboard handler that reads the
  filtered list would need a restructure; buttons meet the task. Possible follow-up.
- The project page has no filters and no full-size viewer (a tile opens the file in a new tab), so it gets the pager only.
- No new control is gated: Previous and Next navigate what the login already sees, and act on nothing.
