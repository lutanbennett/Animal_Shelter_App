# public-views: another branch's anon function is skipped; no answer is not an answer (2026-12-30, `#pvfnc`)

**Problem.** The 2026-10-16 foreign-branch skip covered views only. On 2026-12-29 `0662`, applied to dev before its PR,
failed #2926 and #2928 on two new anon functions.

## Functions

An unlisted function that anon can run is classified by `classifyUnlistedFunction` (`scripts/lib/public-view-owner.mjs`):

- `HEAD` or `origin/main` creates it, renames something to it, or grants it to `anon`/`public`: **FAIL**;
- neither does, and another `origin/*` branch's migration has `grant execute … to anon|public` for it: **WARN, skip**,
  naming the branch;
- anything else, including any git error: **FAIL**.

A function is `foreign` only with an explicit grant. One that anon can run by Postgres's default grant to PUBLIC still
fails everywhere (`check-migration-grants` requires the revoke anyway), and so does a grant written inside a `DO` block.

**Also tightened for views:** git failing on one ref used to read as "no match", so a failure on `HEAD`/`origin/main`
with a match elsewhere would have skipped. Only `git grep`'s "nothing found" counts as no match now.

## No answer

`scripts/lib/no-answer.mjs`: a network error, a 20 s timeout, 408, 429, or a 5xx that carries no database verdict
(a gateway page, classes 08/53/57, `PGRST000`-`003`) is tried three times. Then the check is printed `??`, counted as
inconclusive, and the run exits **3** (1 if anything else failed). It is never `ok` and never `FAIL`. Before, a 503 on
a refused write counted as "refused" (a pass) and a gateway error on a function as a leak. After five unanswered checks
the run stops, so a database that is away does not use up the CI job's 8 minutes.

## Proved

`scripts/check-public-view-owner.mjs` (both directions, throwaway repo) and
`scripts/check-public-views-noanswer.test.mjs` (the real script against a stand-in API, in `npm test`).

## Not done

The headerless-read loop still judges a foreign branch's view (it fails only if that view answers rows with no shelter
header, which is a real leak in the shared database).
