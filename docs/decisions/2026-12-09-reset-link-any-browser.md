# A reset link works in any browser, and lands on "choose a new password" (#lnkbr)

Date: 2026-12-09. Stream `reset-link-real-flow`.

## Step zero
`/auth/confirm` accepted only `type=magiclink` (2026-12-04 decision, "cannot confirm a signup, an email change or a recovery"). That was
scoping the new door, not a recorded security finding: the refusal was a way to ship sign-in links first. Reset mails still carried
Supabase's PKCE verify link, which only the browser that asked can finish.

## What changed
- `confirmLink(d, type)` builds `/auth/confirm?token_hash=…&type=recovery`; the Send Email hook route uses it for `recovery` as it does for `magiclink`.
- `/auth/confirm` accepts `magiclink` and `recovery`, runs `verifyOtp({token_hash, type})`, then `completeSignIn(..., { recovery: type === "recovery" })`,
  so a reset **always** lands on `/account/password?reset=1` (never `next`, never the app home), the same landing the PKCE path already used (#rstsk).
- `signup`, `invite`, `email_change` and any other type still go to `/login?error=email_link`.

## Security reasoning: what the link permits, and what it cannot do
- A recovery token hash is as strong as the PKCE link it replaces: one-use, one hour, held only in the mail. Supabase's own `/verify` accepts the same
  token with no browser binding when the link is opened; PKCE added a binding only on our side. Removing it moves the secret's protection from
  "also needs the requester's cookie" to "whoever holds the mail". That is the same trade already accepted for sign-in links on 2026-12-04, and is the
  only way a phone's mail app can work.
- **Plain statement: the link does create a session for that account, so "never signs anyone in" is true only of where it sends them, not of the session.** It does create a session for that account (verifyOtp always does; the PKCE path did too). It does not sign anyone "into the app": the redirect is fixed to
  set-a-new-password, and `completeSignIn` still signs out a login with no role. Anyone with the mail could also have used Supabase's own link, so no new capability.
- Setting the password without the old one is still gated by `openedByRecoveryLink` (amr `recovery`/`otp` within 30 minutes), unchanged. aal2 for accounts with a second
  step is unchanged.
- Cannot do: confirm a signup or email change, reuse a link (second open: `/login?error=email_link`), choose its own landing.
- Residual risk, same as before: a mail scanner that opens the link first spends it.
- Not done: the stale login-page message still says "open the new link in the same browser" for the old PKCE path; correct while PKCE links exist.

## Proof (driven, dev, port 3008, playwright-core, throwaway login)
Admin-API recovery link (token hash) opened in a **fresh browser context with an empty cookie jar** that requested nothing:
landed `/account/password?reset=1`, no "current password" field; set a new password; went to `/home`; reload stayed `/home`; the new password signed in
(`signInWithPassword` ok); opening the link again -> `/login?error=email_link`; `type=signup` -> `/login?error=email_link`.
Unit: `confirmLink(d, "recovery")` asserted in `auth-mail.test.mjs`.
**Not proved:** a delivered mail. The fix is live only where the hook sends the mail: dev/test after the Worker is deployed with this code, **production only
after Lutan sets `SEND_EMAIL_HOOK_SECRET` and `RESEND_API_KEY` (his `wrangler login`) and the hook is registered**. Until then Supabase's own PKCE mail is sent.

## Measurement of the intermittent failure
Counts kept apart. **Delivered mails read: 0** (impossible from a session). **Real-flow runs: 0 new** (dev's 2/hour mail limit was not spent; yesterday's 2 stand, both fine).
**Admin-API runs (Supabase's side only): 15 new** today (`--api --runs 6`): opened once 6/6 accepted; opened twice 0/3 (`otp_expired`); older link after newer 0/3
(`otp_expired`); through the old PKCE app path 0/3 (no code, expected). Same result as yesterday's 22.
Candidates (nothing newly ruled out; one narrowed):
| Candidate | State |
|---|---|
| Link spent before the person pressed (scanner, double press, older mail) | **Open.** Matches "pasted address worked, button did not" only if pasting happened before the button. Supabase refuses a used or superseded link: measured. Whether anything used it first: unmeasured |
| Wrong browser (PKCE verifier cookie) | **Open for the old link; removed as a cause for the new one** once the hook sends it (proved above: empty-jar context works) |
| Mail rewritten after hand-over | **Open.** Needs a person: right-click the button in a failing mail, Copy link address, compare with the address in the log |
| Who sent production's mail | **Not established.** Production cannot be read from a session; its secrets were absent on 2026-12-08, so Supabase probably sent. A person reads the From address of a production reset mail: `noreply@cooperjaidee.org` = our hook, otherwise Supabase |
Stated plainly: **the intermittent failure is not explained.** What a person must do next: on the next failure, copy the button's address and the pasted one, and say which mail it was (newest or older), and from which app it was opened.
