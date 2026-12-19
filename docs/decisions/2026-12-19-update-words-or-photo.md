# An adoption update is words, a picture, or both (#nodoc t42)

**Lutan, 2026-12-19:** *"It should be either, an update could just be a video or photo with no words or it could be just words or could be both."*

**Rule:** at least one of words or a picture. Neither is refused. Staff approval before anything is public is unchanged, and a picture
still needs its own approval. No migration: `adoption_updates.note`, `public_story` and `adoption_update_submissions.note` were already nullable.

- **Anonymous form** (`src/lib/website-updates/form.ts`): `cleanWebsiteUpdate(raw, { withPhotos })`. The server cannot see a photo when it
  checks the words (each photo is its own request), so the browser says it is sending one (`withPhotos=1`). Every limit, the honeypot and the
  throttle are untouched. A photo-only row stores `note = null`.
- **The empty row.** If every photo of a photo-only send fails, the visitor is told plainly that nothing was sent and to try again
  (`media.nothingArrived`), not thanked. Staff see "No words and no picture arrived" on the card instead of a blank message, and can decline it.
  A row cannot be removed server-side without giving the anonymous caller a delete path, which was judged worse than one declinable row.
- **Staff sharing**: inbox attach refuses only when there is neither a story nor an unattached picture; the resident form refuses only when
  neither a story nor a picture (sent now or already on the update).
- **Signed-in adopter** (`sendAdopterUpdate`): already refused only when neither words nor files. Confirmed, unchanged.
- **Display**: public pages (adoption page, stories, journey, resident card) already draw the story only when present and use a photo alt that
  names the animal; no page description carries the story. The resident tab now shows the "published" marker for a picture-only update.
