# The platform's own paths no longer name a shelter host (#plsso audit)

**Date:** 2026-12-01 · **Stream:** `claude/platform-identity-audit` · **Item:** `#plsso`

## Step zero: most of #plsso had already shipped

Read live on 2026-12-01 with `node scripts/check-deployed-hosts.mjs` (production and UAT read from the
main checkout, which holds the `.env.deploy.*` files):

| Environment | `site_url` today | Hosts deployed | Every host has an `/auth/callback` entry? |
|---|---|---|---|
| production (`dbkodyyxxhtygxcxmfcu`) | `https://cooperjaidee.org` | lannacareforanimals.org, www., cooperjaidee.org, www. | yes (6 entries; the two `lannacare.org` ones predate that name's 301 and are harmless) |
| test = dev (`qxkmhwybjggxvsfxsxbd`) | `https://cooperjaidee-test.lannacare.org` | test.lannacare.org, cooperjaidee-test.lannacare.org | yes |
| UAT (`fsjagxmxjosauwmxwype`) | `https://cooperjaidee-uat.lannacare.org` | uat.lannacare.org, cooperjaidee-uat.lannacare.org | yes |

So **the `site_url` move is done in all three environments** (production by Lutan on 2026-11-26, dev and UAT
with `#pltst`), `platformUrl()` was added by PR #1872, and the Worker's scheduled jobs moved to the platform
host in PR #1929 (`#alrth`). The item's 2026-11-30 retag read the decision, not the state; this file records
the state.

**This stream did not move dev's `site_url`** (deliverable 6): it was already on the product host, so nothing
in dev's auth settings was changed and the sibling stream's sign-ins were not disturbed. No driven sign-in was
run for it, on purpose: `dev-signin.mjs` signs in by password on `localhost`, which never consults `site_url`,
so it would prove nothing about the move. The live readback above is the proof.

## The audit

Searched with `grep` for `lannacareforanimals`, `lannacare.org`, `site_url`/`SITE_URL`, `appUrl(`, `appHost(`,
`jobLinkOrigin(`, `platformUrl(` and `STATUS_ALERT_SITE` across `src/`, `worker/`, `scripts/`, plus
`wrangler.jsonc`. Comments, release notes, manual text and test scripts that name a host as an example are
excluded: they compose no link.

| # | Where | What it assumes | If Lanna's host were unreachable | Code or config | Outcome |
|---|---|---|---|---|---|
| 1 | `src/lib/status/health.ts` `checkReleaseMail()` (Pi side) | asked the Worker about release mail through `appUrl()`, the shelter's address | the status check for release mail went blind | code | **fixed here**: `platformUrl() ?? appUrl()` |
| 2 | `src/app/platform/enquire/actions.ts:33` enquiry mail | `platformUrl() ?? appUrl()` | nothing: every deployed env sets `PLATFORM_HOST`, so the fallback fires only under `next dev` | code | stale comment corrected (it said test/UAT had no platform host) |
| 3 | `worker/index.mjs` scheduled jobs, `STATUS_ALERT_SITE` (`wrangler.jsonc`) | the platform host | nothing | config | done by `#alrth`, PR #1929; UAT has no cron, so no value |
| 4 | `src/lib/site-hosts.ts` `jobLinkOrigin()`: alert mail and calendar links | `APP_HOST` | links in **shelter** alert mail point at the shelter, which is right: they open shelter pages | shelter path | left as is |
| 5 | `src/lib/site-hosts.ts:119` login href when split | `APP_HOST` | shelter staff sign-in; the platform host serves `/login` itself (`PLATFORM_KEEPS`) | shelter path | left as is |
| 6 | `src/lib/auth/two-step.ts` `stepUpHref()` | relative path | nothing: the platform host serves `/admin/security/verify` | code | already correct |
| 7 | `src/lib/google/shelter-google-connect.ts:31` Google connect | the request's own origin + `/admin/google/callback` | follows whichever host is in use | follows the host | left as is |
| 8 | Supabase `site_url` | product host | nothing | config | done in all three environments (table above) |
| 9 | Supabase mail templates | none of production's nine uses `{{ .SiteURL }}` (read 2026-11-26) | nothing | config | done (backlog record) |
| 10 | Google OAuth redirect URIs (`<host>/admin/google/callback`) | one per host that may connect Google | a missing entry refuses that host's connect | config, **his** | count not re-taken, below |

## The Google redirect URI count

**Not counted by this stream.** The "19" in the item is a dated figure with no recorded method, and the list
lives in Google Cloud Console, which this session cannot reach. It is Lutan's to confirm, on this screen:
Google Cloud Console → project **cooperjaidee** → APIs & Services → Credentials → OAuth 2.0 Client IDs → the web
client → **Authorized redirect URIs**. What matters is not the number but that
`https://cooperjaidee.org/admin/google/callback` is on it. Look only; change nothing.

## The allow-list against the hosts (deliverable 8)

Every deployed host in every environment has its `/auth/callback` entry: `check-deployed-hosts.mjs` prints
`ok: every deployed address has an /auth/callback entry` for all three. The move was safe, and is done.

## Fallback or never (deliverable 9)

**Chosen: a platform path asks the platform host first and falls back to `APP_HOST` only where no platform
host is configured.** Every deployed environment now sets `PLATFORM_HOST`, so the fallback is reachable only
under `next dev`, where removing it would break the local enquiry mail and status check for no gain. "Never
consult a shelter host" buys nothing in a deployed build that this does not. **Not changed:** the shelter paths
in rows 4, 5 and 7, which are meant to name the shelter.

## What is left, and whose

- **The UAT rehearsal** (the done-when's last clause). UAT now has a product host, so it is no longer blocked
  on shape. **His**, steps in `docs/platform-identity-steps.md`.
- **The Google redirect URI look**, above. **His.**
