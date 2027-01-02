# Photos to approve shows at most 20 photos a page

Lutan, 2027-01-02, after opening it stopped the live site: *"paginate the page to 20 photos max per page"*.

**What happened, measured on production the same morning.** 324 project photos, 132 resident photos, 48 unnamed, 27 event and 17 origin
items were waiting, and a tab drew all of its own at once. Each picture is a separate request that first asks the database whether this login may
see that file. The Pi served it and groups those asks up to 100 at a time (`access-batch.ts`). While the site was slow, the single-file ask
(`drive_file_access`) was what filled the database, several at once and seconds each, so the other pages waited behind them. That is the
fallback for a group that failed. **Inferred, not seen in a log:** the groups of 100 passed the 8 second limit (the slowest that finished took
6.8 s), and each then became 100 single asks. It cleared by itself once they drained.

- **The limit is on the read, not only on the drawing:** each queue's query takes one page (`queueRows`), so the page also stops loading
  names, and suggestions for unnamed photos, for rows nobody sees.
- **`loading="lazy"` was there and did not help.** An image with no height yet counts as on screen, so all of them loaded. They now have a minimum height.
- **Each tab keeps its own page** in the address (`projectsPage=3`), so approving, refreshing or switching tab does not lose the place.
- **Past the end is the last page**, because approving the last photo on it is the normal way to get there. Headings and tabs still count everything waiting.
- **Ticks are for the page in view:** Approve ticked photos only ever sends photos that are on screen.

**Found, not fixed:**

- The permission check itself. `public_drive_files` reads 22 public views to answer, about 0.4 s for one file on a quiet database, before the
  private files are looked at. Any page with many private photos pays it. It needs a migration.
- A group that fails because the database is busy is asked again one file at a time, which adds load exactly when there is too much.
