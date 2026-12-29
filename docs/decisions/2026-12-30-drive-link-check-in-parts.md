# The dead Drive link check works in parts (#stkjb t2)

On production it needed one request per hundred stored files in a single tick and never had them: all 881 ticks since
2026-12-18 stood aside.

- **A pass is spread over ticks.** `drive_link_progress` (0666) holds the last id asked, the running totals and the dead
  rows. No row means no pass under way. `drive_link_checks` is written only when a pass finishes, so the page never shows
  half a result.
- **Keyset by id, in "C" order.** An id added below the place waits for the next pass; a removed one is simply not there.
- **What a tick spends.** It is still the last stage. A call costs the shelter list, the slice, the credentials, the
  token, the save and one request per hundred ids; it takes `left - 5` batches (at least 1, at most 10), so the reserve
  and the heartbeat are never touched.
- **A pass under way comes before any other shelter**, so one shelter's passes cannot be left half done.
- **No usable account** ends the pass at once with everything still to ask counted as unasked, as before.

**How many ticks.** Production's count is not read here; the 23 requests it needed means about 2,100 files. With the 10
left the last stuck tick implies (6 after four reads), 4 batches a tick, about 6 ticks (90 minutes). At the minimum of 6
left, 21 ticks. Ticks with less than 6 left stand aside and lengthen that.

**Finished, from the database:** a `drive_link_checks` row with today's `checked_at` and no `drive_link_progress` row for
the shelter. Part way: the progress row, whose `ids_asked` rises.

**Proved on dev** with the real route code and a 6-request budget: 305 files in 4 calls (100, 200, 300, 305), 48 dead
found, progress row gone at the end.
