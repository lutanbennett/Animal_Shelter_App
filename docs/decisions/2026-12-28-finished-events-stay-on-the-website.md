# Finished events stay on the website (#evpst t1)

- "Ended" is one function, `hasEventEnded` (`src/lib/events/ended.ts`), now used by the public Events page and
  both staff pages, so they cannot disagree.
- The note that a finished event moves to Past events by itself shows beside the button on any published event,
  so it is read before the event ends too. "Are you sure?" is asked only for a finished, published one.
- The waiting-photo count on the list is read and drawn only for a login that can `photos.approve` (the brief's
  rule). The event's own page still shows its count to everyone on it, as before.

Found, not fixed: `loadPhotoCounts` (`src/lib/events/staff.ts`) reads one row per photo across all events, so
PostgREST's row cap would undercount once there are more than about 1000 event photos.
