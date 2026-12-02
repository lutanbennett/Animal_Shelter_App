# #plsso: nothing remains to build; the product sign-in no longer depends on any shelter

**Date:** 2026-12-02 · **Stream:** `claude/platform-signin-home` · **No code, no migration, no auth-provider change.**

## Deliverable 1, in one sentence

**Nothing remains of `#plsso`:** `site_url` is the product host on every environment, `#cjlgn` (the finding its
head still waited on) merged today as PR #2001, and the one thing still open on the product host (production's
`cooperjaidee.org` `shelter_hosts` rows, detached on dev only) is `#cjlgn`'s own recorded press after a release, not
this item's.

## What was read

- `docs/decisions/2026-12-01-platform-identity-audit.md`: `site_url` product host on all three environments (read
  live 2026-12-01, production and UAT from the main checkout's `.env.deploy.*`).
- `node scripts/check-deployed-hosts.mjs`, run today on test (the only environment this worktree holds credentials
  for): `site_url` = `https://cooperjaidee-test.lannacare.org`, both deployed hosts have a `shelter_hosts` row and an
  `/auth/callback` entry. Production and UAT were not re-read here; their 2026-12-01 readbacks stand.
- `stepUpHref()` (`src/lib/auth/two-step.ts:26`) is a relative path, so it cannot cross hosts; `/admin/security/verify`
  is in `PLATFORM_KEEPS` (`src/lib/site-hosts.ts:185`), so the product host serves the second step itself.
- `docs/decisions/2026-12-02-product-login-identity.md` (#cjlgn): a request that names no shelter is the product's
  own context, proved both directions on dev. Test's `cooperjaidee-test.lannacare.org` has a NULL `shelter_id`:
  that is test's shape, not a fault.

The detour Lutan saw on 2026-11-22 was the `site_url` default (then Lanna's host). That setting is moved, so an
unlisted sign-in is no longer thrown at a shelter.

## Deliverable 5: what archiving a shelter does to a product administrator's sign-in

**Established by reading, not driven against production** (nothing here touches production):
`resolve_shelter_site()` (`0428_shelter_state.sql:70-77`) answers `id: null, archived: true` for any host of an
archived shelter. A null id is exactly the shape of the NULL-`shelter_id` product hosts, which the front-door
sign-in (`#fdsgn`, `2026-11-28-platform-front-door-signin.md`) handles and which Lutan proved on test and UAT
(`#pltst`, done 2026-12-01). With `site_url` on the product host nothing in the sign-in default points at the
archived shelter. So archiving Lanna does not take the platform's sign-in with it.

**One honest limit:** production's `cooperjaidee.org` rows are still bound to Lanna until `#cjlgn`'s detach press
after the next release. Until then, an archived Lanna would turn those rows into the null shape by the rule above,
but the *archived: true* flag would reach the page; whether any page prints "closed" text on the product host was
not driven. Settling it needs a dev shelter archived and the product host loaded, which the console's archive
button on a throwaway shelter (`#tstsh`) can do: handed to `#cjlgn`'s proof, not made a new item.

## Handed over

Nothing new. Still his, unchanged: the production detach press (`#cjlgn`) and the look at Google's authorised
redirect URIs (audit table row 10). No auth setting was written.

## Shelter identification

Touched nothing in how a shelter is identified (no overlap with `shelter-fallback-column`).
