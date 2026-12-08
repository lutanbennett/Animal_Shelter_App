# A password reset link always asks for the new password (#rstsk)

## The fault

The destination ("choose a new password") rode in the `auth_next` cookie, which lives ten minutes. The link lives an hour.
Opened later, the link signed the person in and landed them on the home page with the old password unchanged.

## The choice: read it from the exchange (shape b)

Lengthening the cookie (a) keeps correctness hanging on a second thing surviving beside the one the link already needs.
auth-js saves `/recovery` beside the PKCE code verifier when a reset is asked for, and `exchangeCodeForSession()` returns it as
`redirectType`. The exchange cannot happen without that verifier, so every reset link that signs anyone in is also known to be a
reset link. The session's `amr` claim was not used: a recovery and an emailed sign-in link can both read `otp`.

`src/lib/auth/password-reset.test.mjs` runs the installed auth-js against a fake server, so an upgrade that drops
`redirectType` fails the tests.

Consequences:

- `requestPasswordReset` no longer sets `auth_next`. It drops a leftover provider cookie, so a failed reset link is not reported
  as a failed Google or Microsoft sign-in.
- Every branch of `completeSignIn` that keeps the session (staff, adopter, platform front door) sends a recovery to
  `/account/password?reset=1`. A login with nothing here is still signed out and told.
- `/account/password` is now served on the platform host; without that the front door redirected it to `/platform`.
- A link opened in another browser still cannot be finished (no verifier). It signs nobody in, and the message now says the
  password has not changed and to ask again in the same browser.

## Readings on dev, headless Chrome, 2026-12-08

The link was Supabase's own `/auth/v1/verify?token=pkce_…&type=recovery`. Dev's redirect list does not hold this stream's port,
so verify answered with the test site's address and the same `?code=` was opened on localhost.

| Code | Case | Landed | Session |
| --- | --- | --- | --- |
| before | cookie kept | `/account/password?reset=1` | yes |
| before | `auth_next` deleted | `/home` | yes |
| after | no destination cookie | `/account/password?reset=1` | yes |
| after | stale `auth_next=/residents` | `/account/password?reset=1` | yes |
| after | other browser | `/login?error=signin` with the new message | no |
| after | password then saved | `/home` | yes |

Deleting the cookie stands in for waiting: its expiry is the only thing that changes at ten minutes. Nobody waited 55 minutes.

Dev's hourly mail limit was used up after the two "before" runs. For the "after" runs the app still wrote its own verifier cookie;
the server half of the link was made with `admin.generateLink` plus a `flow_state` row and a `pkce_` token for one throwaway
login, removed afterwards. `generateLink` alone does not make a PKCE link.
