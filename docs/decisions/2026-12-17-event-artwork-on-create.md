# Event artwork chosen while creating the event (#evart t3)

The create form saves the event, then sends the file to `/api/events/[id]/photos` and marks it cover with `setEventCover`:
the gallery's own two doors, no second write path. The route now also returns `photoId`. The photo is approved through the
ordinary queue. If either step fails the event stays and its page says so (`?artwork=failed` or `nocover`).
The chooser asks `events.run`, which is what the route asks and also what the create page requires, so today no login sees
the page without it.
