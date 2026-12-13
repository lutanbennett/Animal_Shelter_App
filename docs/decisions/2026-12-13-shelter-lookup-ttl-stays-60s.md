# 2026-12-13: the Worker's shelter lookup stays cached for 60 seconds (`#tnstl` t4)

**Cost:** about 480 ms on a miss (the 2026-12-12 burst, as recorded on `#tnstl`), once per host per minute per edge isolate. Warm requests pay nothing.

**Why not longer:** the cached entry is not only the host-to-shelter map. `resolve_shelter_site` also returns the website state (open, locked, off) and whether the shelter is archived (`worker/shelter.mjs`). A longer TTL delays a newly added host going live, and also delays locking or switching off a website and closing a shelter taking effect. The second matters more than half a second.

**A longer TTL would help little:** it only saves a miss when the next request reaches the same isolate within the window.

**Not done:** serving the old answer while refreshing in the background would hide the delay, but keeps the same staleness for one more request. Not worth it unless a cold miss is shown to be felt; the larger page costs are `#lgcch` and `#hdrsq`.
