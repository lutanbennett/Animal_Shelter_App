# The Files page draws the tree its views emit (`#fpnav` t1, t2)

**What changed.** `0568_file_index_levels.sql` rebuilds `file_index` with two new columns, `parent_area` (`residents` / `projects` / `finances`) and
`year` (a bill's year, else null), and adds `file_index_areas` (parent, area, count). `file_index_groups` carries both columns too. All three stay
`security_invoker`, behind `files.browse`: a level groups rows the login can already see. The page (`src/app/management/files/page.tsx`) lost its
six-name `AREAS` list and the bills special case; it lists whatever `file_index_areas` returns, and ignores a `parent`, `area` or `year` in the
address that is not among them. Only the words for the levels stay in the dictionary (`parents`, `areas`, `undated`).

**Design calls.**
- Maintenance, events and outreach sit under Projects (the agreed tree has Events and Community Outreach under Projects); maintenance jobs are
  project-like work and the tree has no other home for them. Bills sit under Finances.
- A bill's year comes from `attachments.date_taken`, which holds only a known DAY (`billAttachmentDate`). A bill known only to its month or year,
  or to nothing, reads **Undated** here although Drive files it under its year. Closing that needs the bill's precision on the index: not done.
- The month level under a year is not drawn: the flat list's month filter covers it.
- Admin/Website/Temp are not mirrored: the page lists files hanging off records, as `2026-12-08-files-page-kinds.md` decided.

**Found, not fixed.** The page has no action controls, so deliverable 2 (buttons drawn by card) had nothing to gate.
