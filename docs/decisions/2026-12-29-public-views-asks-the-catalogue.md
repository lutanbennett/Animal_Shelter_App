# The public-tier check asks the database what anon is granted (`#sblog` t1)

## What was sending the refused requests

Test project edge logs, 24 hours to 2026-12-29 about 01:30 UTC, about 66,000 refused requests:

| Source (by network) | Refused |
|---|---|
| GitHub Actions runners | 58,789 |
| Amazon networks | 5,694 |
| Home connections | 1,416 |

The GitHub ones are `scripts/check-public-views.mjs` (the `public-views` job), the only CI job that calls the Data API
on an ordinary run: 112 CI runs that day, and its one-per-run `fixed_outgoings` read appears about 84 times. It was
also run by streams from this PC and elsewhere, which is the rest: the Amazon and home rows show the same paths.
Those two were identified by path, not by tying each request to a run. The nightly tenancy canary also calls the
Data API and was not counted separately.

One run made 885 requests to the Data API, 739 of them refused.

## What changed

With an access token for the project, the check reads anon's table, column and function grants in one catalogue
query (`scripts/lib/anon-privileges.mjs`). A refusal those grants already guarantee is reported without a request.
Measured on dev: **885 requests and 739 refused before, 157 and 11 after**, with the same assertions, all ok.

Every assertion is still made. The difference is how a "refused" one is answered:

- the catalogue says anon has **no** grant: Postgres refuses it, so it is not tried;
- anything else (a grant exists, the name is unknown, no token, the query fails): the real request is made and
  judged exactly as before. A catalogue answer can never fail a check, and only "not granted" can pass one;
- the first read, write, column and function refusal of each run is tried over HTTP anyway, which proves the anon
  key really is role `anon`;
- the two public-form inserts, and every read or behaviour check that expects an answer, are requests as before.

What it no longer does: send each individual refusal through the Data API. A fault where the Data API let anon do
something the database does not grant anon, on one object only, is not something it can do: it runs as that role.

## CI

`public-views` now gets `CATALOGUE_TOKEN` from the secret `SUPABASE_ACCESS_TOKEN`, the read-only dev token the nightly
catalogue lint uses (Database: Read). A separate name on purpose: `SUPABASE_ACCESS_TOKEN` would also move the shelter lookup onto the Management API,
where a refused token ends the run.

## Not done

How often the job runs is unchanged (every pull request and every push to `main`). Branches cut before this merged
keep the old script until they merge `main`, so the daily figure falls as they do (`#sblog` t5 measures it).
