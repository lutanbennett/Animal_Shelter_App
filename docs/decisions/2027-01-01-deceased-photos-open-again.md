# Photos of a deceased animal are open again (#dclck t4)

`0052` let a resident's photos and videos be changed after death. `0577` restated `enforce_deceased_lock_attachment()` from `0026`'s
body ("never restated since", which was wrong) and dropped that opening. `0682` restores it on top of `0577`'s body. Nothing else is
loosened; which other refusals stay is Lutan's (`dclck.t2`).

**Lesson for the next restatement of a function:** read the last migration that defined it (`grep -ln <name> supabase/migrations`), not
the one that created it.

Production was not read by this stream (the worktree has no production env file). The refusal there rests on `0577` shipping in
`0.59.0` (`docs/releases/2026-12-19-0-59-0.md`) and on the #dclck item's record of an approval refused on production.

Found, not fixed: approving or re-homing a photo from `/photos/approve` does not refresh a deceased resident's Drive archive
(`src/app/photos/approve/actions.ts`, `pending-actions.ts`); the resident's own Photos page does. "Refresh archive" on the banner covers it.
