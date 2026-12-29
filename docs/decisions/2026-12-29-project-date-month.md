# A project's date can be just a month and year (#pjmon t1)

- `project_folders.project_date` stays a `date`; `project_date_precision` (`day` default, `month`) says whether the day is
  real (0663). A month is stored as the 1st, so ordering and `sort_date` need no change; a check constraint holds that.
  A second column, not text or a nullable day: every reader of the date keeps working, and every saved day is kept.
- The folder name is `YYYY-MM name` for every dated project, month or day (Lutan, 2026-12-29, on the item), in Drive,
  on the Files page (`file_index`, 0663) and in Projects. The number is Gregorian in every language, as in Drive.
  Categories keep their plain names. This replaces the `YYYY-MM-DD name` of 2026-12-17.
- Screens that show the date itself show "Oct 2022" for a month; `<time>` and JSON-LD carry `2022-10`.
- The form is a "month and year only" tick that swaps the date box for a month list and a year.

## Found, not fixed
- Drive folders already named `YYYY-MM-DD name` (Lanna has one, Temple Puppies) keep that name until the folder is renamed
  or its date changes to another day: that is #pjmon t2's rename of the three real folders.
- A folder with no cached Drive id is still not renamed (as recorded 2026-12-17).
