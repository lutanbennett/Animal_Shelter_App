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
The two counts are separate and are not to be added together. **Delivered-mail runs: 0.**

**Real-flow runs (app form, Supabase, app callback; mail rebuilt): 2.** Both pressed the button in the browser that
asked, 6 s and 11 s after asking. Both reached "choose a new password". Button address and printed address identical in
both. The PKCE verifier cookie was present. Two runs say nothing about a failure rate; the brief asked for ten and the
mail limit stopped it.

**Admin API runs (Supabase's side only): 22.**

| Case | Result |
|---|---|
| opened once | accepted 12 of 12 |
| opened a second time | refused `otp_expired` 3 of 3 |
| older link after a newer one was made | refused `otp_expired` 3 of 3 |
| opened after 11 minutes | accepted 1 of 1 |
| taken through the app | "That sign-in didn't complete" 3 of 3, expected: no PKCE code |

## Candidates
**None is dead.**

| Candidate | State |
|---|---|
| Button rewritten | Our code writes the same address twice (2 runs, and by construction). Rewriting after hand-over: **untested** |
| Link expiry | Supabase still accepts at 11 minutes (1 API run). 55 minutes and the app's side after a delay: **untested** |
| Link already used (scanner, second press) | A used link is refused (3 API runs). Whether any scanner uses it: **untested** |
| Older mail opened after asking again | The older link is refused (3 API runs). A plausible way to get an intermittent failure, not shown to be Lutan's |
| Wrong browser | **Untested** in the real flow |
| Broken or missing cookie | Present and working in 2 of 2; a failure to keep it is **untested** |
| Google sign-in pressed between asking and opening | **Untested** |

## Follow-up
`node scripts/drive-reset-link.mjs --port <yours> --patient --repeat 3 --runs 10 --late-minutes 11`, over a long
sitting. It covers the pasted address, another browser, a scanner first, a second press, the older of two mails, the
Google button in between, ten button presses and an 11-minute delay. Looking at a delivered mail still needs a person.
