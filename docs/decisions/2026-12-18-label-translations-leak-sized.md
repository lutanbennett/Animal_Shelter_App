# The label half of Management → Translations leaks every shelter's rows, but cannot write to them

**2026-12-18. Backlog `#lblsh` t1 (sizing only; no migration).** Reported 2026-12-13: the screen listed `Sample cattery` and
`Sample kennels`, which are not Lanna's. Measured on dev by `supabase/harness/lblsh_labels_harness.sql` (a rolled-back
transaction, a login of shelter A holding only the translations cards, `request.jwt.claims` and `x-shelter-id` set,
`trusted=false`) and by the new named check `node scripts/check-production.mjs label-translations-by-shelter --env test`.

## Reads: leak, and why
`label_translations()` is owned by `postgres` (BYPASSRLS), so the per-shelter policies never run inside it, the same cause
as `0522`. It loops over every row of `translatable_labels` and never mentions a shelter. As a card-holding login of `lanna`
it returned 1264 rows; rows of another shelter came from 5 of the 24 registered tables
(frequency 129, residents 108, enclosures 21, roles 19, zones 8). `features` has no `shelter_id` column and cannot be judged.
`site_content` ids repeat across shelters, so a join by id alone over-counts there; the check counts by "no row of this
id belongs to my shelter" for that reason.

## Writes: no leak
`propose_label_th`, `approve_label_th` and `set_label_th` are owned by `rls_definer`, so RLS binds their statements. Asked
about a shelter-B row, propose returned false and wrote nothing, approve found no proposal, and the row carried no harness
text afterwards. Severity: the read leak is vocabulary exposure and a screen full of rows that cannot be saved; no cross-shelter write.
This is protection by ownership, not by a shelter test in the function, so t2 should keep the owners as they are.
Not tested: an empty-text propose, which runs a `delete from label_drafts` before any row check (bound by RLS too, but unmeasured).

## Found beside it, not fixed (for the planner to file)
- `set_label_th` and `approve_label_th` are refused **for an own-shelter row too** on dev: `rls_definer` has no execute on
  `private.labels_with`. If production matches, Save & approve for labels fails for everyone. Check `has_function_privilege`
  on production before anything else; it is outside this sizing.
- `label_translations_for(text)` (0512) fails for every caller (rls_definer cannot read `auth.users`) and nothing in `src` calls it.

## The fix specification (t2)
In `label_translations()`'s dynamic query, for every registered table that has a `shelter_id` column, add, in
`shelter_scope_select`'s words: `and (x.shelter_id is null or x.shelter_id = public.current_shelter_id() or public.is_trusted_caller())`.
Shelter-less rows stay visible (as platform rows did in 0522); a trusted caller is unfiltered. Keep `security definer` and the
owner (`docs/decisions/2026-12-11-translation-queue-was-every-shelters.md` explains why not re-own). Join `label_sources` and
`label_drafts` on shelter as well where they carry it. After it, the check must print "None of the rows returned belongs to another shelter."
