# The residents list has one search box; a chip reader uses it

`#onebx` t1. The "Scan a chip" box was a second GET form sending the same `q` to the same page, so
removing it takes nothing away: `src/app/residents/page.tsx` already recognises a full 15-digit chip
(spaces and dashes allowed), jumps to that resident, or offers a new resident for an unknown one.

One thing the second box did give: it was always empty, so a second scan could not be added to the end
of the last search. `FocusSearch` now **selects** what is already in the box (it used to put the cursor
at the end, 2026-10-08), so a scan or a new search replaces it. To add to a search, press the right
arrow or click in the box first. A person who clicks into a filled box and then scans still has to clear
it, and the manual says so.

The placeholder is "Name, ID or chip number" (Thai, and a Lao machine draft). It no longer lists Thai
and other names; those still match.
