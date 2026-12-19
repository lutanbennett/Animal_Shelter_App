# 2026-12-19: where a stopped test plan is caught, and what a cited .sql file means (#tpres #tpsql #dnsin #wrtst)

**Step zero:** none of this had shipped. `check-test-plan.mjs` had no release-time mode and looked for `.sql` names only in `supabase/migrations/`.

## #tpres: ask at release time, with a flag CI never passes
The 2026-11-05 rule stands: in CI a plan still being written passes. New `--finished` (with `--except <file>` for the cut's own plan) turns the same "not written yet" lines into exit 1. It is run by hand at release (`docs/release-procedure.md`). Alternatives: make CI fail (rejected, 2026-11-05 and `continue-on-error`); a third always-on check (rejected: the existing by-hand step missed eight plans because it had no instrument; now it has one). Handovers 792 and 793: Result set to `pass with accepted defects` with a line saying they were never completed; nothing is claimed as watched.

## #tpsql: the harnesses WERE committed
Rule: a harness is committed in `supabase/harness/` (97 are). The three plans were fine; the checker only looked in `supabase/migrations/`, so it warned falsely every release. It now looks in both. A name on a line saying `not committed`, `fictional`, `illustrative` or `made-up` is exempt, so a plan citing a deliberately absent file can go quiet. The three plans needed no edit (all their files exist; verified).

## #dnsin
`since` is now `since_commit`; `check-deferred-notes.mjs` refuses a value that is not a 7-40 character hex sha, and the file says what it is for. Only reader of the file: `check-deferred-notes.mjs` (grep of scripts, src, docs, .github); it passes the value to `git diff` as a ref, never as a date.

## #wrtst t1
One line in section 6 of the template: a fix leaves an automated test, or `n/a: <why no test could have caught this>`. The checker's ordinary checkbox shapes already accept it.
