# Backfill of the existing project folders' dates (#pjdat t5)

Decided by eye, per Lutan 2026-12-13 ("Yes") and 2026-12-17 (month-only stays empty).

| Folder | Date set | New name | Why |
| --- | --- | --- | --- |
| Temple Puppies 10th Aug 2026 | 2026-08-10 | Temple Puppies | Full day in the name; the Drive name is derived as `2026-08-10 Temple Puppies`, so keeping it would read the date twice |
| Doi Suthep Puppies October 2022 | empty | unchanged | Month only; no day is invented and there is no month-only column, so the month stays in the name |
| Sanpakwan caged dogs | none | unchanged | Its name carries no date |

`scripts/backfill-project-dates.mjs` takes this table (ids, no parsing), dry-run by default, `--apply` to write, `--env`
required. It refuses the whole run if a name or date differs from what the table expects, and is re-runnable.
Found, not fixed: a folder with a cached `drive_folder_id` is not renamed in Drive by the script (UAT has none cached);
the script prints a note for such a row. Ids were read from UAT, a copy of production; the script refuses if production's differ.
