# 2026-12-02 — Google sign-in on a trial host (#trlgs): what is established, what is not

**One testable sentence.** *A sign-in started on `trial-<n>.<domain>` can only come back to that host if
`https://trial-<n>.<domain>/auth/callback` matches an entry in the production Supabase project's Redirect URLs list; if it
does not, Supabase sends the browser to `site_url` instead.* **That sentence is the likeliest cause and is NOT yet
established for production**, because production's list could not be read from this stream (`.env.deploy.production` is not
in a worktree and a production read is the planner's). Nothing here changed any auth setting.

## The two candidates, weighed

1. **Redirect URLs list (likeliest).** `signInWithProvider` builds `redirectTo: callbackUrl(origin)` from the request's own
   host (`src/app/login/actions.ts`, `requestOrigin()`), so on a trial it is `https://trial-<n>.<domain>/auth/callback`.
   Read on **test** (`node scripts/check-deployed-hosts.mjs`, read-only): the list is
   `localhost:3000/auth/callback`, `test.lannacare.org/auth/callback`, `lannacare.org/auth/callback`, `test.lannacare.org/**`,
   `cooperjaidee.org/auth/callback`, `cooperjaidee-test.lannacare.org/auth/callback`; **no entry would match a trial host**,
   and `site_url` is `https://cooperjaidee-test.lannacare.org`. Nothing in `makeTrialShelter` adds one, and it could not.
   *Not established for production* (unread).
2. **`#sndpt`'s: the address is dotted and unattached.** This one is **weakened by his own report**: he saw *the sign-in
   page branded LCA*, so the trial host answered with the app and a certificate. An unattached host would not have served
   a page at all. It stays possible only if the error page came from a different address than the sign-in page.

## What I could and could not get

- **Actual error: NOT obtained.** The Worker tail and the Pi journal are production; I did not read them (production reads
  are refused in worktrees, no tail access here). The brief's own point stands and sharpens: `src/app/auth/callback/route.ts`
  turns every failure it anticipates into `/login?error=<code>`, so it does not render a server error. And an unlisted
  return address does not 500 at Supabase either: it lands on `site_url` carrying `?code=…`, with the PKCE verifier cookie
  left on the trial host. **So the Redirect URLs theory explains a failed sign-in but does not by itself explain a *server
  error page*.** Something threw, or the page was not the app's. Only the one log line settles it.
- **Reproduction: partial, on the test project, read-only.** `GET /auth/v1/authorize?provider=google&redirect_to=<host>`
  with three hosts (a listed one and two trial-shaped ones) all answered `302` to Google identically: **Supabase does not
  reject an unlisted address at the start**, the check happens on the way back, after a real Google login that cannot be
  scripted. So this proves *the start of sign-in works on any host*, and nothing about the return. Production was not
  touched and no trial shelter was made anywhere.

## Hand-over (his dashboard; I changed nothing)

Supabase dashboard, **production** project (`dbkodyyxxhtygxcxmfcu`), Authentication → URL Configuration → **Redirect URLs**
only (never Sign In / Providers → Google, see `docs/platform-identity-steps.md`):

1. **Look first, change nothing:** is any entry like `https://trial-*.…/auth/callback` already there? Tell Claude.
2. If not, add **one** line per trial domain, with the real trial domain in place of `<trial domain>` (the domain the
   newest trial address uses; read it from `/platform/shelters`):
   `https://trial-*.<trial domain>/auth/callback`
   `*` matches inside one label (the matcher is `**` any, `*` within a segment, `docs/decisions/2026-11-20-callback-allowlist-check.md`),
   so this admits only `trial-<anything>` hosts, not the whole domain. Adding a line is additive and cannot lock anyone out.
3. **A wildcard is possible** (test already holds `https://test.lannacare.org/**`; it is a plain list entry, no paid
   feature). **It widens what sign-in will accept**, which `2026-11-20-login-next-callback.md` weighed against and declined
   as a default; scoping it to `trial-*` is the narrow form, and it is once, not per shelter.
4. Then press Sign in on a trial host. **If it still shows a server error, the one line that settles it is the production
   Worker/Pi log for that request**; send it and this item continues from there.

## What this means for `#sndbt`'s one-press button

If production's list has no trial entry, **every press makes a shelter nobody can sign in to** until the dashboard entry
exists; with the single `trial-*` wildcard line it is a one-time step, not per press. For the planner to file: *the press
should say so (or `check-deployed-hosts.mjs` should flag a trial host with no matching entry) until the wildcard is in.*

## Not done, deliberately

No code change: the cause is not established as code. `#trlgs` stays open, retitled, tagged `lutan` for the dashboard look
(his hands: the Supabase dashboard is the only place the list can be read or changed).
