# The storage figure can read high: say so, do not reconcile (#stdrf)

The gauge (#shqta, `2026-12-07-storage-allocation-gauge.md`) sums a ledger of file sizes. A file removed through the
app comes off it (`forgetFileSize`, called by `DriveClient` on trash and delete). A file removed by hand in Drive, or
inside a folder trashed whole, does not. So the item's "only ever goes up" is true of removals made outside the app only.

**Decision: one line on the shelter's tile and on the platform console. No reconciliation walk.**

Why, from the production reading of 2026-12-09 (`node scripts/measure-storage.mjs --env production`): shelter `lanna`
holds 1,003 files, 1,134.3 MB; the whole account uses 1,223.3 MB of 409,600 MB (0.3%); Drive's trash holds 42.6 MB;
987 of the files are under a year old and one is over five years old. A walk would spend real complexity correcting a
figure nobody can be misled by yet. How often files are removed by hand was not measured; the reading above is of size
and age.

**Revisit when either happens:**

- a shelter's figure passes half of its allocation (the point at which an overstatement could start a conversation), or
- a shelter, or Lutan, sees a figure that does not match what is in Drive.

The older "added in the last 30 days (files since removed are not counted)" now says "removed in the app", because next
to the new line it read as the opposite.

**No release note yet.** The line is drawn only on the platform-storage tile, and production has neither `0496` nor
`0497` (#stgpr), so nobody there can see it. #stgpr's release note should mention it.
