# A project folder takes videos (#pjvid t1)

**Built 2026-12-31.** Migration `0680_project_videos.sql`; routes `src/app/api/projects/[id]/videos/{start,finish}`.

- **Upload path copied from the origin pair**, which is the resident pair without the adoption and category fields: the browser sends
  the file straight to a Drive resumable session, and both routes ask `projects.photos`, as the photo route does.
- **A new video waits for approval** (`attachments_approval_stamp` now treats a project `media_kind = 'video'` like a picture).
  No back-fill: no route could have added a project video before.
- **Videos stay off the website.** `public_project_photos` already takes only picture file names. `public_projects` did not: its
  cover and photo count read any approved attachment, so an approved video could have become a public cover and, through
  the file-access views, been served signed out. Both now skip videos.
- **The folder's website panel ignores videos**: they neither block publishing nor get approved by its "Approve the photos"
  button (which would approve something nobody had watched). They are approved in Photos to approve.
- **A video cannot be a folder's cover** (no button, and the action refuses it).
- Videos cannot be held while Drive is disconnected, as for residents.
- `#pjvid t2` (loading Teresa's real folder) stays open: it needs Lutan.
