# Check once on the other private-photo pages, and a check that keeps it (#phstd t9)

Follows `2027-01-02-pictures-checked-once-by-the-page.md`, which put the note (`src/lib/photos/page-files.ts`) on Photos to approve only.

## What changed

- **`noteShownFiles()` (`src/lib/photos/check-once.ts`)** wraps `rememberPageFiles()` so a page does not have to find its own shelter,
  and keeps public files out of the note, because a noted file is served as private and loses its shared cache:
  - `{ neverPublic: true }` for files no public view lists (clinic reports and documents, procedure and blood-test pages, medication
    labels). Nothing is asked: **0 permission questions** for the page and its pictures.
  - otherwise one `public_drive_files()` ask (0662, the same function the photo route reads) takes the public ones out, so the page
    costs **one question instead of one per picture**. A failed ask notes nothing, which means "ask", never "no".
- **Now checking once:** the resident hub (header photo, memes strip), every resident section page's header photo, the Photos section,
  Procedures, the blood-test detail (loaded on open), the header photo viewer, the resident edit page's photo picker, clinic visits,
  project folders, clinics, contacts (placed residents), the files browser, Stocktake's label photos, Make a meme's photo grids and
  Upcoming visits. Every one reads its rows with the signed-in client; none uses the service role.
- **`scripts/check-photo-standard.mjs`, in CI's static job.** A script, not a unit test, because it is a rule about the source tree (like
  `check-next-cache-apis.mjs`) and needs no server. It fails on a `page.tsx` or resident-hub section that selects a `drive_file_id` and
  neither checks once nor is named in its `NOT_YET` list, and on a `NOT_YET` entry that has gone stale, so the list only shrinks.
  Proved: removing the call from `stocktake/page.tsx` made it exit 1 naming that file; restored, exit 0.

## What the check cannot see (said so it is not mistaken for a guarantee)

- A page whose rows come through a helper (`projects/[id]` via `loadProjectPhotos`, the Photos section via a `photoSelect` variable).
  They check once; the scan just does not see the column.
- Server actions. Most select a file id to change it, not draw it, so a loader action opts in by calling `noteShownFiles` itself
  (`viewer-photos.ts`, `loadBloodTestDetail`).
- `NOT_YET` today: 4 public pages (their photos must stay cached, so they never note), 8 website/shop editors whose photos are mostly
  public, 7 paper pages (bills, deliveries, donations, foundation papers) opened by link. The last two groups are later work, not exemptions.

## Measured on dev, 2027-01-02 (machine load 85% CPU, four streams building)

`pg_stat_statements` calls matching `drive_file_access|can_see_drive_file|is_public_drive_file|public_drive_files`, summed before and
after the pictures are fetched again with `cache: no-store`. "Without" is a second login that never opened the page asking for the same
pictures, which is what every page did before.

| Page | Pictures | Questions with check-once | Without |
|---|---|---|---|
| a resident's Photos section (12 photos, 8 drawn) | 8 | 0 | 8 |
| `/management/files?view=all` (files browser, first page) | 34 | 1 | 36 |

Machine load read as 85% CPU after the runs. On the files page the one remaining question is not explained: a public file is not noted and costs one ask, and the shared dev database counts other streams' asks too. The "without" run got some 502s from the dev server under load; the 36 questions were still asked.

The page's own one `public_drive_files()` ask happens at page load and is not in the "with" figure; the pictures themselves cost 0.
The dev database is shared by every stream, so a concurrent stream's photo requests could only have raised the counts, not lowered them.

## Why pictures were asked one at a time on 2 January although the Pi groups them (the open question)

**Established, from `src/lib/photos/access-batch.ts` and its callers:** there are five ways a picture is asked about alone.

1. **A failed group falls back to one ask per file.** If `drive_file_access_many` errors (for instance a statement timeout, which is
   what the slow check of that morning would produce before 0693 kept its plans), every file in the group is asked singly: the
   failure multiplies the load exactly when the database is already struggling.
2. **Videos never group:** `src/app/api/videos/[fileId]/route.ts` calls `driveFileAccess()` directly.
3. **The Cloudflare fallback never groups** (`batchedFileAccess` returns the single ask on a Worker), so any request served there is single.
4. **A caller that brings its own client** (the vet file route, `servePhoto` with `client`) asks alone.
5. **Groups are formed by a 20 ms window.** Lazy-loaded pictures arrive as the person scrolls, each more than 20 ms after the last, so
   each forms a group of one. That is indistinguishable in the logs from "not grouped".

**Not established:** which of these happened on 2 January. It needs the Pi's request log or production's `pg_stat_statements` for
that morning, neither of which a stream can read from a worktree. Check-once removes all five for the pages above, because a noted
picture asks nothing at all.
