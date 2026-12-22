# Bill accounts are counted, not mirrored, into UAT (#blimp t63)

2026-12-22. Counts only.

Measured with `bill-tables-counts` (read-only): production holds 0 bill_accounts and 0 premises; UAT holds 0 and 0.
`load-bills.mjs` inserts the accounts it needs (line 242) as part of a load, so a rehearsal does not depend on a mirrored account.

**Decision: no copy.** An account is keyed to a branch and a premises (0 rows anywhere, t46's), and a copy would have to remap both. Not worth building for zero rows.

**But the gap must not be silent** (t39 closed on a reading of production, not on code). `reset-uat-bills.mjs --export` now records production's account count, and a `--from` dry run prints `WARNING ... NOT mirrored` the day it is above 0, and says when the export predates the count. Whoever sees that warning builds the mirror.
