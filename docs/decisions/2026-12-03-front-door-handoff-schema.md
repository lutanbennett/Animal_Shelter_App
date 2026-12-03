# 2026-12-03 — The one-time handoff token: schema and specification for the app half (#sgnwf step 4)

**Shape settled by Lutan, 2026-12-02: "One-time handoff".** The chooser link goes through a route on the
product host that mints a short-lived single-use token; the shelter's own host exchanges it for a session.
**Auth cookies stay host-only.** Widening the cookie to `.cooperjaidee.org` and serving shelters on paths of
one host are NOT the shape and are not revived here.

**Step zero, 2026-12-03:** `src/lib/auth/next-cookie.ts` and `src/lib/supabase/*` set no cookie `Domain`
(grep for `domain` returns nothing), so a session is host-only today. No handoff table, route or decision
existed. The gap was real.

**This PR is the schema (migration `0475`) and this specification. It does NOT build** the mint route, the
exchange route, or the chooser link change. Those are the app half, the next batch.

## The table: `front_door_handoffs`

| Column | Meaning |
|---|---|
| `id` | Row id. Never sent to a browser. |
| `token_hash` | **SHA-256 (64 lowercase hex) of the token.** The token itself is never stored, so a leaked read yields nothing presentable. Unique. |
| `user_id` | The login the token is for (`auth.users`). |
| `shelter_id` | The ONE shelter it is for. |
| `created_at`, `expires_at` | Expiry is stored, not inferred. A check constraint forces `expires_at > created_at` and `<= created_at + 2 minutes`, so no code path can mint a long-lived token. |
| `used_at`, `outcome` | Set together on the first redeem attempt that finds the row unused and unexpired. `outcome` is `ok`, `wrong_shelter` or `role_gone`. The row is kept, so the record of use survives. |

**Access:** `service_role` only. No policy, no grant to `anon` or `authenticated`, so no login of any card or
role can read, mint or redeem. The three functions are `security invoker` and executable by `service_role`
only, so they sit under no card gate and widen nothing (`check-hard-coded-security.mjs` passes: no policy,
no definer function, no role read). No role is read by key or name anywhere.

## Enforcement: single use is in SQL, not the route

`handoff_redeem()` burns the row with one `update ... where used_at is null and expires_at > now() returning`.
Two exchanges racing for the same token cannot both win: the row lock decides. Proven in
`supabase/harness/0475_handoff_harness.sql`. The route does not need, and must not add, its own
read-then-write check.

## Lifetime: 30 seconds by default, hard cap 120 seconds (constraint cap 2 minutes)

The token lives only for the redirect from the product host to the shelter host, a second or two. 30 s
leaves room for a slow phone on a Thai mobile network and a cold Worker start, and is short enough that a
token leaked in a log or history is dead before anyone can use it. `handoff_mint` refuses a TTL under 5 or
over 120 seconds (`bad_ttl`).

## Functions (all `service_role` only)

- `handoff_mint(p_user_id, p_shelter_id, p_token_hash, p_ttl_seconds default 30) returns timestamptz` (the
  expiry). Raises `bad_hash`, `bad_ttl`, `shelter_closed`, `no_role`. **It takes the login as an argument, so
  the route must pass the id of a session it has just verified on the product host (`auth.getUser()`), never
  a value from the request.** It refuses a login that holds no `user_roles` row at that shelter or a closed
  shelter. This is the same test `my_shelters()` applies, so the exchange can never reach a shelter the
  chooser would not have listed.
- `handoff_redeem(p_token_hash, p_host) returns table (outcome, user_id, shelter_id)`. Always exactly one
  row; `user_id` and `shelter_id` are filled only when `outcome = 'ok'`. Outcomes: `ok`, `unknown`,
  `expired`, `used`, `wrong_shelter`, `role_gone`. `p_host` is the host the shelter's site saw
  (`requestHost`, never a value the visitor chose to send); the function compares
  `resolve_shelter_host(p_host)` with the token's shelter.
- `handoff_purge() returns int`: deletes rows expired more than a day ago. Nothing schedules it yet; the app
  half may call it from the mint route (cheap) or a Worker job.

## How the app half must do it (decides nothing further)

**Mint**: `GET /platform/handoff?shelter=<shelter id>` on the PRODUCT host only.
1. Require a verified session (`getUser()`). None: redirect to `/login?next=/platform/shelters`.
2. Ask `my_shelters()` as the signed-in login (not service role): the shelter must be in the list, `host` not
   null, `archived` false. Otherwise send back to the chooser; do not mint.
3. Generate 32 random bytes, base64url it as the token, SHA-256 hex it, call `handoff_mint(user.id, shelter, hash)`
   with the service role (register the call site under `serviceRoleSites`). Any raise: back to the chooser
   with the reason, never a 500 page.
4. 302 to `https://<that shelter's primary host>/auth/handoff#t=<token>`. **The token travels in the URL
   fragment, not the query string**: fragments are not sent to servers, so they do not reach access logs or a
   `Referer`. The shelter page reads `location.hash` and POSTs it, then clears the hash with
   `history.replaceState`. Send `Cache-Control: no-store` and `Referrer-Policy: no-referrer` on both.

**Exchange**: `POST /auth/handoff` on the SHELTER host, body `{ token }`. A POST so the token is in no URL
and a prefetcher or link scanner cannot spend it (they issue GETs).
1. Hash the token and call `handoff_redeem(hash, <request host>)` with the service role.
2. Switch on `outcome`. **Every non-ok outcome does the same thing for the visitor**: no session set, redirect
   to the shelter's ordinary `/login` with a plain "please sign in" message. The specific outcome goes to
   the log only, so a probe learns nothing. (`wrong_shelter` and `used` after an `ok` from someone else are
   worth logging at warn.)
3. On `ok`: mint a session for exactly the returned `user_id` through the Supabase admin API
   (`generateLink` of type `magiclink`, then verify it server side, or the equivalent), set the cookies with
   `nextCookieOptions()` (no `Domain`: host-only), and redirect to `/`.
4. **Re-ask the database on arrival before landing:** the arrival page runs the ordinary shelter checks as
   that login (a role at this shelter). `handoff_redeem` has already refused a lost role, and the normal
   per-request checks stay the authority.

## What it must never become

Not a second way in: a token is only ever minted for a login that is signed in on the product host AND holds
a role at the named shelter right now, and is checked again at redemption. It authenticates nobody who was
not already signed in on the product host. No new permission, card or role is involved, and Admin and the
adopter exception are untouched. Support for someone opening a shelter's address directly is unchanged (its
own sign-in; `#trlgs`).

## Not built, said plainly

The mint route, the exchange route, `src/lib/auth/handoff.ts`, and the chooser link change
(`src/app/platform/shelters/page.tsx` still links straight to the host). Until they land a person still
signs in a second time, and `trial-1` (no attached address, `#sndpt`) cannot be entered at all.

## Proof

`supabase/harness/0475_handoff_harness.sql`, run on dev with `node scripts/run-harness.mjs`, rolled back:
a token cannot be used twice, an expired token is refused, a token for shelter A is refused on B's host
and burned, a role removed between mint and exchange is refused, a login with no role cannot mint, a long
TTL is refused, and `authenticated` can neither read the table nor run the functions. **The harness sets no
anon claims and proves nothing about anon scoping** (anon has no grant at all, which is the protection).
