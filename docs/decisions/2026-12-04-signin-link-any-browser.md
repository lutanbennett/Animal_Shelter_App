# The emailed sign-in link works in any browser (#lnkbr)

Date: 2026-12-04. Stream `signin-link-any-browser`.

## Step zero
Confirmed before building: the emailed link was PKCE (`signInWithOtp` + `emailRedirectTo: /auth/callback`, finished by
`exchangeCodeForSession`, which needs the code verifier cookie of the requesting browser), and `failedSignInCode(undefined)` returned
`google`. PR #2073 had changed neither.

## (a) Absent cookie names no method
`failedSignInCode` now returns `signin` for an absent or unknown cookie, shown as *"That sign-in didn't complete. Please try again."*
(`login.errors.signInFailedGeneric`, English and Thai). It names no button and says nothing about the address, so the sign-in-link
form's "same reply for every address" property is untouched. Committed on its own.

## (b) Shape chosen: token-hash link, not a typed code
The mail now carries `<host>/auth/confirm?token_hash=…&type=magiclink`; `src/app/auth/confirm/route.ts` calls `verifyOtp`, which needs
nothing from the browser that asked, then runs the same post-session logic as the callback. That logic moved, unchanged, into
`src/lib/auth/complete-sign-in.ts` so the two doors cannot drift (a login with no `user_roles` row is signed out either way).
Chosen over the typed code because it keeps the one-press journey; the 8-digit code is **not** built (it would be a second journey to
verify). It remains the answer if a mail client that pre-fetches links proves to be a problem.
The route accepts only `type=magiclink`, so it cannot confirm a signup, email change or recovery.

## Deliverable 4: who composes the mail
PR #2073's hook route (`/api/auth/send-email`) composes the body, so the link is built there (`confirmLink` in `auth-mail.ts`; host
taken from `redirect_to`, the page the person asked from). **But that hook is not registered yet** (its own decision file: a dashboard
field, plus two Worker secrets). Until it is, Supabase still sends the PKCE mail from its template and the link stays browser-bound.
So **the fix is live only once the planner presses the Send Email hook field on that project** — not scripted, per the 2026-11-26 rule.
I did not change the Supabase template (also a dashboard field, and one template serves every shelter's host).

## Deliverable 5: the old PKCE path
`/auth/callback` still accepts a PKCE code, unchanged, for Google, Microsoft and any link already in an inbox. A stale PKCE link opened in
another browser now fails with the honest message from (a). The email-link arm of the callback is dead once links minted before the hook
press have expired (one hour), so after the press plus an hour nothing sends a link to it; nothing needs deleting because Google and
Microsoft still use that route.

## Wording
Hook-sent mail no longer says "only in the browser where you asked". The login-page strings (intro, "sent", failure) dropped the
same-browser claim. `docs/email-templates/signin-link.html` and its dictionary words are unchanged: they describe Supabase's own mail,
which is still browser-bound until the hook is registered.

## Proof
Driven with `playwright-core`, dev (port 3008): a link was minted with the admin API (`generateLink`, magiclink) and opened in a brand
new browser context with an empty cookie jar, which had requested nothing. It landed on `/admin` with session cookies set. Opening the same
link a second time went to `/login?error=email_link`. `/auth/callback?code=…` with no provider cookie went to `/login?error=signin` and showed
the generic message. **Not proved:** a real delivered mail on UAT, because the hook is not registered there; the mail body, the Resend
send and the hook signature path are unit-tested only.

## Still browser-bound / known limits
- Until the hook press: everything (the mail is Supabase's).
- After it: nothing about the browser. From the Gmail app on a phone the link opens in whatever browser the app uses and signs in there.
- The "where to land afterwards" page rides in a cookie set in the requesting browser (`auth_next`), so a link opened elsewhere lands on the
  default page, not the page that sent them to sign in. Cosmetic.
- A mail scanner that opens the link first consumes it (one-use). Unchanged from before; the typed code is the fallback if it shows up.
