# #nulbn and #ckdev: a check that should have said something, and did not

## NUL bytes (#nulbn)

`src/app/platform/content/page.tsx` used a raw NUL byte as a composite-key separator (from `a8766e29b`). It is now
written as the JavaScript escape. The TypeScript token values before and after are identical, so nothing renders
differently, and `git ls-files --eol` reads `i/lf` instead of `i/-text`. No existing check could see it: the code is valid.

**Guard: `scripts/check-no-nul.mjs`, its own CI job `no-nul`.** The item asked for `scripts/lib/readonly-checks.mjs`.
That file holds SQL checks run against a live project with a token, and this one reads the working tree, so it went
in a standalone script with a test, like the other tree checks. The job has no `needs: changes`, so a documents-only
pull request is checked too. Judged by extension, because git's binary guess is what the NUL fools.

## Which CI jobs read the live dev database (#ckdev)

**One: `public-views`.** Established from `.github/workflows/ci.yml`: it is the only job given a Supabase secret
(`TEST_SUPABASE_*`). `check` builds with placeholders, and every other job gets no secret except `migration-numbers`
(`GH_TOKEN`, which asks GitHub about open PRs, so other streams can redden it too, but its message already names them)
and `audit` (the npm registry; cannot block).

The scheduled `tenancy-canary`, `tenancy-catalogue` and `tenancy-shared-tables` workflows also read live projects, but
run on a timer or by hand, so they never turn a pull request red.

## Why the 2026-10-16 foreign-branch skip did not help

`public-views` already skips an unlisted view that another branch's migration created, but only in the grant loop. The
headerless loop added on 2026-11-21 never asks, so `public_platform_costs` failed on every branch.

## Chosen: name the cause, change no verdict

Every failure about a named object now ends with whose change it probably is (this branch, another branch and its
migration file, already on main, or no migration anywhere), and the closing summary says the check reads the shared dev
database. The words only describe a failure; they decide nothing.

- **Not extending the skip to the headerless loop:** that assertion is the one that finds a cross-shelter leak, and the
  item says it must not be weakened.
- **Not a per-branch database:** one job, one seen instance. Out of proportion.

What it still does not do: a sibling's PR is still red until the owner fixes it. It now says so in one line.
`scripts/check-public-views-cause.test.mjs` runs the real check against a stand-in Data API in a throwaway repository.
