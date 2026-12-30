# #onelk t2: the What-is-waiting lists lose their menu tiles

- **Same `replacedBy` mechanism as t4**, with `/review` as the replacing page: a login holding `hub.waiting` gets no tile for
  `/awaiting-documents`, `/uploads/waiting`, `/photos/approve`, `/text/approve`, `/website-updates` or `/admin/held-files`.
  Anyone else keeps them. Layout only; every page's guard is unchanged.
- **`replacedBy` can list two pages.** Files held is replaced by System status (t4) and by What is waiting.
- **"Menu pages" includes the old Operations, Management and Settings landings** (and the group tiles that lead them), not
  only the subject hubs. Those landings honour `/review` only (`replacedByWaiting`); the t4 tiles on them are as they were.
- **Not changed:** the home screen's card tiles, a page someone moved or copied in Menu layout, and the sidebar.
