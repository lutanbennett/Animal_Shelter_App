# Dev's public_site_content view re-owned, and a replaced view must now restate its owner (#vwown)

**Dev database only.** Dev holds disposable test data; production was already clean (`#vwown`'s release reading), was not
read or written by this change, and no shelter's real rows are involved.

## What was wrong
Read on dev 2026-12-08: `public.public_site_content` owner `postgres`; after `0504`, `rls_definer`
(`public_site_content_photos` was `rls_definer` both times). `postgres` has BYPASSRLS, so the per-shelter policies did not
apply to the view. The view's own `where` still limits an ordinary caller to the request's shelter (0430), so this was the
second lock missing, not rows seen to leak.

## Why nothing caught it
`create or replace view` keeps the existing owner, and ownership is not in `schema_migrations`, so `--drift` and
`assert-schema.mjs` cannot see it. In the migration files the last thing to re-own this view is `0375`'s loop; the item's
mention of `0441` is about a different view (`public_platform_content`). **How dev's copy came to be owned by `postgres` is
not established.**

## The rule added (`check-tenancy-migrations.mjs`, blocking)
From `0504` on, a file with `create [or replace] view` must, in the same file, set `security_invoker`, or say
`alter view ... owner to rls_definer`, or have an `ALLOWED` entry, **whether or not the view already existed**. Before,
an existing view was skipped. Restating the owner is a no-op where it is right, and repairs a database where it is not,
so the rule needs no knowledge of the live owner. It builds on `2026-11-14-tenancy-reown.md` and
`2026-11-26-tenancy-catalogue-gate.md`.

- Files below `0504` are never judged: applied files are not edited, so an old `--base` must not fail on them.
- It does not see a view made inside a DO block or by dynamic SQL, or an owner changed by hand. The nightly
  `check-tenancy-catalogue.mjs --strict` still covers those.
- Fixtures are in `scripts/check-tenancy-catalogue.test.mjs`, beside the other migration-gate tests.

## Found, not fixed
`create or replace view` without `WITH` **drops** `security_invoker` (measured on dev in a rolled-back transaction:
reloptions empty after the replace). `scripts/lib/view-owners.mjs` models the option as kept unless a `with (` is restated,
which is wrong for that case. The new rule makes a new file restate it, so the gap is in that second check's model only.
