# What the website shows of an origin's story (#ostry t6, 0659)

Lutan decided the shape on 2026-12-26: per origin, not on the website / the same story / a separate website story.

- **`website_story_public` is generated** from the choice. It is the only thing translated, queued for approval and
  published, so a private story never reaches a translator, the approval queue or the public view. "Same" keeps no
  second copy.
- **Approval reuses `text.approve`** and the existing queue. The stamp compares what the website would show, so editing a
  private story leaves an approval alone, and editing a shared one sends it back.
- **The public view carries no origin name or date.** An origin's name is a staff label and can hold a person or a place.
  The page is headed "Where <animal> came from", at `/adopt/<resident>/origin`.
- Choosing "not on the website" drops the Thai translation rows (nothing public to translate); choosing it again queues a
  fresh one. The separate text itself is kept.
- Archived origins keep their public story: archiving only removes them from the intake picker.
- Production needs migration 0659 before the release that carries this code.
