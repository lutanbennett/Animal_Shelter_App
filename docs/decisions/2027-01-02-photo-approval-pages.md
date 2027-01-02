# Photos to approve shows at most 20 photos a page

Lutan, 2027-01-02, after opening it stopped the live site: *"paginate the page to 20 photos max per page"*.

**What happened, measured on production the same morning.** 324 project photos, 132 resident photos, 48 unnamed, 27 event and 17 origin
items were waiting, and a tab drew all of its own at once. Each picture is a separate request that first asks the database whether this login may
see that file. While the site was slow, the single-file ask (`drive_file_access`) was what filled the database, seven at once and seconds each, so the
other pages waited behind them. It cleared by itself once they drained.

**Not established:** why they were asked one at a time. The Pi served the page, and it groups these asks up to 100 at a time
(`access-batch.ts`). A group that fails is asked again one file at a time, and a video is always asked about on its own, so it was one or both.

- **The limit is on the read, not only on the drawing:** each queue's query takes one page (`queueRows`), so the page also stops loading
  names, and suggestions for unnamed photos, for rows nobody sees.
- **`loading="lazy"` was there and did not help.** An image with no height yet counts as on screen, so all of them loaded. They now have a minimum height.
- **Each tab keeps its own page** in the address (`projectsPage=3`), so approving, refreshing or switching tab does not lose the place.
- **Past the end is the last page**, because approving the last photo on it is the normal way to get there. Headings and tabs still count everything waiting.
- **Ticks are for the page in view:** Approve ticked photos only ever sends photos that are on screen.

**Found, not fixed: the check does far more than it needs to.** Timed on production, signed in as an Admin, quiet database:

| Asked | 1 file, first ask | 100 files |
|---|---|---|
| Is it public? (`public_drive_files`, 22 public views) | 948 ms | 110 ms |
| May I see it? (`can_see_drive_files`, 16 tables) | 264 ms | 50 ms |
| Only the photo's own row, by the shelter and card rules | 21 ms | 30 ms |

So the cost is per question and hardly per photo, and one file at a time is the worst way to ask. The page has already read those rows
under the same rules. Letting it ask once and hand the answer to its pictures is the follow-up (Lutan, 2027-01-02: *"filter first (my
shelter / shelter photos, then check permissions once, then return results)"*).
