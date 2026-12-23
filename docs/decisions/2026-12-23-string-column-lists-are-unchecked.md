# A column list is a string, and nothing was reading it (CR-47)

**The fault.** Migration `0600_drop_th_columns.sql` dropped `residents.breed_th` and `residents.colour_th`.
`src/app/residents/[id]/page.tsx` and `src/app/residents/[id]/edit/page.tsx` still named `colour_th` in their
select list. PostgREST answers such a read with 400 / `42703`, both pages throw on a read error, and the person
sees "This page couldn't load". Found by a read-only code review on 2026-12-23 and reproduced on dev the same day.
`0.59.3` (this code, with 0600 applied) is the release on production, so production very likely shows the same
on those two pages. **That has not been seen directly on production**: the release record says nothing signed-in
was verified there.

**The fix.** `colour_th, ` removed from both lists. Neither page used the value; the Thai colour is read from
`labels` (`src/lib/residents/labels.ts`).

## How it got past every check

1. **Typecheck cannot see it.** `.select("id, name, colour_th")` is a string. The Supabase client here is not
   given generated database types, so the row comes back loosely typed and a missing column is not a type error.
   0600's own decision file says "`typecheck` passed against the new shapes"; true, and it proved nothing about
   this.
2. **The 0600 stream searched the database, not the app, for this table.** It read the catalogue for functions,
   views and triggers naming a `_th` column (thorough, and it found readers its brief had missed). For app code it
   followed the callers of the labels helpers. These two pages never called a helper with the column: they only
   listed it, unused, so no search for a *use* led to them.
3. **No test reads a database**, and `next build` does not run a page's query.
4. **The release pre-flight had no signed-in check on any environment.** The smoke test's app lines were
   `n/a: no signed-in production session`. Test (`test.lannacare.org`) runs the dev database, where 0600 was
   already applied, so one signed-in click on an animal there would have shown it before production.

## What now stands guard

- **`scripts/check-dropped-columns.test.mjs`** (in the `test` gate and CI, no database). It reads every
  `alter table … drop column` in the migration files, minus anything a later file adds back, and fails when a
  `.from("<table>")` chain in `src/` names one: in a select list, a filter or order call, or an insert/update
  object. Proven both ways: it passes on this branch and fails naming both pages with `colour_th` put back.
- **`node scripts/check-query-columns.mjs`** (reads a live database, so not a gate). The same reading of `src/`,
  checked against `information_schema.columns`, so it also catches what the offline test cannot: a column a
  **view** stopped exposing (0600 recreated 24 views without their `_th` outputs) and a table rebuilt by
  drop-and-create. `--env production` reads production's catalogue once and writes nothing.
- Both share `scripts/lib/query-columns.mjs`, which parses `src/` with the TypeScript compiler and resolves a
  list held in a const (same file, or imported by name).

## The sweep (measured on dev, 2026-12-23)

`check-query-columns.mjs` against dev (`qxkmhwybjggxvsfxsxbd`): 1,223 select lists and 7,854 column names read,
**none missing** once the two lines were fixed; with the two lines put back it named exactly those two. Thirteen
places it could not read (ten select lists built at run time, and three columns behind two foreign-key hints on the donation page); `--verbose` lists
them. Separately, every column name dropped by 0599 to 0607 (`0600`'s `_th` columns and `0601`'s
`suppliers.is_clinic`) was searched for by name in `src/` and `worker/`: what remains are form field names,
in-memory fields filled from `labels` (`src/lib/site/content.ts`), import-sheet headings and comments. No
other reader of a dropped column.

**Not covered by either check:** `.rpc()` results, `.or("…")` filter strings, run-time lists, and SQL inside
`scripts/` (0600's decision file already lists three fixture scripts that insert `name_th`).

## Found, not fixed

- **The release procedure has no step that runs `check-query-columns.mjs --env production` after production's
  migrations are applied**, and no signed-in click on Test. Either would have caught this before the deploy. Not
  added here: the procedure is the release manager's document and a new backlog item needs Lutan's yes first.
- `check-query-columns.mjs --env production` was **not run** in this stream (a production read from a worktree).

## Reaching production

Code only, no migration. It reaches the live site with the next release; the production deploy is Lutan's.
