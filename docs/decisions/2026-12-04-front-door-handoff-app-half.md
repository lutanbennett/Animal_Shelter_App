# 2026-12-04 — The one-time handoff, app half (#sgnwf step 4)

Implements `docs/decisions/2026-12-03-front-door-handoff-schema.md` as written. Where this file differs, it says so.

## What was built
- `src/lib/auth/handoff.ts`: token (32 random bytes, base64url), SHA-256 hex, the service-role calls (`handoff_mint`, `handoff_redeem`, `handoff_purge`) and the session-credential helper. Registered under `serviceRoleSites` and in the eslint service-role allow-list.
- `GET /platform/handoff?shelter=<id>` (product host): verified session, `my_shelters()` as the login (not service role), then mint, then 302 to `https://<host>/auth/handoff#t=<token>`. Every refusal returns to the chooser (`?handoff=<reason>`), never a 500. `no-store` and `no-referrer` on every response.
- `/auth/handoff` (shelter host): GET serves a small page that reads `location.hash`, clears it with `history.replaceState` before doing anything else, and POSTs `{token}` to the same path. POST redeems and sets the session. The page is a route handler rather than a `page.tsx` so that GET and POST share one path, as specified; the CSP allows inline script.
- The chooser links each shelter to the mint route. `/auth/handoff` is on `PUBLIC_PATHS` and `LOCKED_PUBLIC_PATHS` (signed out by definition).
- A login-page message `?error=handoff` ("Please sign in.") that every non-ok outcome shares.

## Deliverable 7: which session mechanism works — MEASURED
`auth.admin.generateLink({ type: "magiclink", email })` returns `properties.hashed_token` without sending mail; `supabase.auth.verifyOtp({ type: "magiclink", token_hash })` on the cookie-bound server client then signs in and writes the ordinary host-only cookies. Verified against the pinned `@supabase/supabase-js ^2.116` on the dev project: the exchange signed in the right user and landed on `/home`; a second use of the same token, a token on an unknown host and a malformed token each landed on `/login?error=handoff` with **no** auth cookie. The code checks `verifyOtp`'s returned user id equals the redeemed id and signs out if not. Side effect: GoTrue records a one-time magic-link token against that login; it is consumed by the same call.

## Cookies (deliverable 4, a deliberate difference)
The brief said `nextCookieOptions()`. That helper is the `auth_next` cookie, path-scoped to `/auth/callback`, so it is the wrong cookie for a session. The session cookies are written by the Supabase server client with `authCookieOptions`, which sets **no `Domain`**. Driven proof: the auth cookies' domain is `localhost` only (host-only). `next-cookie.ts` is untouched.

## Deliverable 8: purge
`handoff_purge()` is called from the mint route, fire-and-forget after a successful mint. Why: it is one indexed delete of rows expired over a day, it needs no new Worker job, schedule or secret, and the table only grows when people use the chooser, which is exactly when it is called. A failure is swallowed: housekeeping never blocks a visitor.

## Outcomes and logging
Every non-ok outcome (`unknown`, `expired`, `used`, `wrong_shelter`, `role_gone`, a malformed token, a failed session mint) gives the visitor the identical redirect to `/login?error=handoff`. `wrong_shelter`, `used` and a failed session mint are logged at warn, the rest at log. The token is never logged.

## What was proved, and what was not
Driven with Playwright against `next dev` on :3001 (dev shelter, `x-lanna-public-host: test.lannacare.org`): first use signs in; second use, unknown host and garbage token are refused identically; the mint route returned 302 to `https://test.lannacare.org/auth/handoff#t=<43 chars>` with no-store and no-referrer, and `?handoff=not_yours` for a shelter the login does not hold. **Not drivable locally:** the real two-host hop (product host to the shelter's own host in one browser), because `next dev` resolves the shelter from `DEV_SHELTER_ID`, not the host, and the redirect is to `https://<host>`. That wants a deployed test host.

## Found, not fixed
None in scope. Note for the planner: `trial-1` has no attached address (`#sndpt`), so the chooser still shows "No address yet" for it; unchanged.
