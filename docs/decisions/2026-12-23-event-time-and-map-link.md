# Event start/end time and a map link (#evart t2, migration 0610)

- **Columns:** `fundraising_events.start_time`, `end_time` (nullable `time`) and `map_url` (nullable text, check `^https?://`). Every existing event stays valid; the public view `public_fundraising_events` carries all three (appended at the end, grants restated as in 0600).
- **Time zone: none stored, none converted.** An event happens at a place, so the time is the wall-clock time at the venue and is shown exactly as typed. The app has no per-shelter zone setting to convert to (#regst is not needed: nothing is shifted), and a stored zone would only invite a wrong conversion on the Workers' UTC clock. The form hint says "shown as the time at the venue".
- **Map link:** one link drawn as *Get directions* on the event page. No geocoding, no embedded map, no key. The form accepts http or https and adds https:// if the scheme is missing (`checkEvent` in `src/lib/events/form.ts`).
- **Empty means nothing drawn:** an event with no time shows only its date; no link when no map_url.
- **Part B (artwork)** was already the cover photo (t1, t3); nothing built for it.
- Time inputs are the browser's own `type=time`, so they show in the visitor's clock style; the stored value is always 24-hour.
