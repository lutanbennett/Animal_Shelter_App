# A stray comma in a select list stops the whole read

**The fault.** `c13822feb` (2026-12-21, first shipped in `0.59.2`) took the last column off two select lists and left
the comma before it. PostgREST answers "failed to parse select parameter" and returns no rows:

- `src/lib/diets/special-list.ts`: Medical, Feed Special Diets said "Couldn't load the special diets".
- `src/app/residents/[id]/edit/page.tsx`: the Housing box showed no current enclosure. The page does not look at that
  read's error, so nothing said why.

**No data was harmed by the second.** The save looks up the animal's enclosure itself (`edit/actions.ts`) and records a
move only when a different one is picked; blank means no move.

**Why nothing caught it.** `check-dropped-columns.test.mjs` and `check-query-columns.mjs` read both lists and passed
them: every column named exists. Their shared reader threw empty items away before looking.

**The guard.** `scanQueryColumns()` now also returns `malformed`: every `.select()` string with an empty item, nested
embeds and rpc results included. The test gate fails on any. It failed on exactly these two lists before the fix, and
found no others. `select("")` and an empty embed `rel()` are legal and are not reported. A list built at run time is
still unread.

**How it was found.** The `0.60.0` release opened every page signed in, on the release's own build, against dev data.

**Not done.** The Edit page still ignores the error of its enclosure read.
