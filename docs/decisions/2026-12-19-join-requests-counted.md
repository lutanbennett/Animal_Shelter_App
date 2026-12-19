# 2026-12-19: waiting join requests are counted with the other access requests (#jnreq)

**What.** A login that works at another shelter and asked to join this one (`shelter_access_requests`, 0567) is now part of
the count on System status ("Waiting for access") and of the Review access requests task on My tasks and the menu badge. It
is one number: logins holding no role anywhere plus join requests pending at THIS shelter (`declined_at is null`). Count and
the oldest request's age only, never who (`countJoinRequests` in `src/lib/auth/join-requests.ts`, service role as the table has
no client grant).

**Who sees it.** Unchanged: the status page and the My tasks row are the places the existing count already was, and the actions
that answer a request ask `refuseUnlessAdmin` (admin plus two-step) — no new check and no new card. Found, not changed: the My
tasks row and nav badge are drawn on `perms.isAdmin`, the status page by its own page rule; both match the existing count.

**The cache.** The old result was cached under one key per server instance. It was safe only because the count was the same
for every shelter. The join-request part is one shelter's, so one key would show shelter A's count to shelter B for up to a
minute. The key is now `access-requests:<shelter id>` (`none` with no shelter), and `forgetWaitingAccessRequests()` clears every
`access-requests:` key (`forgetCachedPrefix` in `src/lib/status/run.ts`), because the roleless part is global and any change to it
changes every shelter's number. Asking (`askToJoinShelter`), approving and dismissing already called it, so the count refreshes
as before.

**Proof (dev, driven with `driven-session.mjs`, 2026-12-19).** A disposable login holding a role at `demo` asked at
`test-shelter-2` and at `trial-2` (rows written by service role; the Ask press itself was proved by #rqoth). As the throwaway
Admin of `test-shelter-2`: status 9 (8 roleless + 1 join) → pressed Deny/Confirm on the join row → status 8, My tasks 8, row
`declined_at` set, and the `trial-2` request still pending. A first attempt used a login with no role anywhere and counted
twice; that was my setup, not the code, and is not realistic since asking needs a role elsewhere. A read inside the cache minute
showed the old number (8) until the minute passed: expected, the seeding script runs in another process.
Not driven: reading the count AS `trial-2`'s admin (needs a second server on that shelter); the per-shelter key and the
`.eq("shelter_id")` filter are the evidence. bennett3 was not touched.

**Words.** `my.accessRequests.about` said "waiting for a role", no longer true of a join request: now "waiting for access"
(en and th). New manual topic `asking-to-join-a-shelter` (English only).
