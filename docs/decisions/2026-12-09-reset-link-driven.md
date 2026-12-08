# The password-reset link, driven (#lnkbr). Measured, not fixed

`scripts/drive-reset-link.mjs` runs the reset repeatedly in headless Chrome on dev. **No cause was found and nothing
was fixed.** No auth setting was changed.

## How a mail is "read"
It cannot be: no session has a Resend key or a mailbox. The harness drives the app's own form, reads the token Supabase
stored, and builds the mail with the Send Email route's own `verifyLink`, `authMail` and `renderMail`. **Delivered mails
read: 0.** Anything Resend or a mail app does to a message is untested.

## Which sender
**Dev: our own route** (test Worker). Supabase's auth log, 2026-12-08 22:15 UTC: `Hook ran successfully`,
`https://test.lannacare.org/api/auth/send-email`. **Production was not read.** The 0.55.0 release manager found
`SEND_EMAIL_HOOK_SECRET` and `RESEND_API_KEY` absent there on 2026-12-08, and recorded that Supabase therefore sends.
That last step is worth one look: an enabled hook that refuses is expected to fail the request rather than fall back
(not measured here), and the button with a printed address that Lutan described is drawn only by our layout. The From
address on a production reset mail settles it. If the sender changes, the link's shape may change and these runs must
be repeated.

## Why two kinds of run
Dev allows very few auth mails (`rate_limit_email_sent = 2`); a batch was refused with `email rate limit exceeded`.
Raising it was rejected: the same auth config holds Google sign-in, the only way in, and dev is shared. Admin API links
(`--api`) are not limited but carry no PKCE code, so **the app refuses every one (3 of 3)**; they measure only Supabase's
side. `--patient` collects real-flow runs slowly.

Dev's redirect allow-list names `localhost:3000` only, so the harness drives `127.0.0.1:<port>`, which Supabase accepts.
That needed `127.0.0.1` in `allowedDevOrigins` (`next dev` only).

## Results
RESULTS

## Candidates
CANDIDATES
