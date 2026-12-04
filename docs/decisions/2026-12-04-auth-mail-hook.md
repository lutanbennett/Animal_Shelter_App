# Auth mail carries each shelter's own name: the Send Email hook (#snam2)

Date: 2026-12-04. Stream `auth-mail-hook`. Lutan chose the hook (b) on 2026-12-03; option (a), one `smtp_sender_name` field, is not the plan.

## Step zero
Before this change auth mail (password reset, emailed sign-in link) was sent by Supabase through Resend SMTP, with one project-wide
sender name; no hook was registered and no code called Resend (`grep` for send-email / api.resend.com found nothing in `src/`).
Production was not probed (not reachable from a stream).

## What was built
`POST /api/auth/send-email` (`src/app/api/auth/send-email/route.ts`, pure parts in `src/lib/auth/auth-mail.ts`, tested). Supabase calls
it; the route sends through Resend as `"<shelter> (via CooperJaidee)" <noreply@cooperjaidee.org>`, using `shelterSenderName()` (no second
naming rule). Only `magiclink` and `recovery` are sent; any other action is refused (422) so a half-made mail never goes out.
The proxy lets the path through signed out; the signature is the guard. The route is listed in `serviceRoleSites`.

## Which shelter's name? (the open question)
**The shelter whose host the link points at**: `email_data.redirect_to` is the page the person asked from, and it is resolved with the
same `resolve_shelter_site` lookup the Worker uses. **Not `user_roles`**: a login with roles in two shelters has no right answer there,
whereas the page they used is unambiguous. No host, an unknown host, a failed lookup, or the product's own host signs as plain
`CooperJaidee`, never a guessed shelter (widen, never narrow). No schema change.

## The secret
Supabase signs its call with the Standard Webhooks scheme; a secret is generated when the hook is created (`v1,whsec_...`). The route
verifies HMAC-SHA256 over `id.timestamp.body` with a 5-minute tolerance and refuses everything else (an unverified endpoint is an
open relay). It is read from **`SEND_EMAIL_HOOK_SECRET`**, a Worker secret. The mail key is **`RESEND_API_KEY`**, also a Worker
secret; Resend keys are scoped per domain, so it must be one sending access for `cooperjaidee.org`. Neither value is in the repo.

## What is NOT done, and is the planner's / Lutan's
Registering the hook is a **dashboard field** (Authentication, Hooks, Send Email, HTTPS, URL `<host>/api/auth/send-email`), and the
two Worker secrets must be set; a scripted `config/auth` write is forbidden (it broke UAT sign-in 2026-11-26). Until then Supabase keeps
sending the mail itself, exactly as before, so merging changes nothing live. The delivered-mail proof (Resend log showing the From
name) is therefore `pending`, and no release note is ticked.
Also seen, not touched: the "it says Google" message in `link-error.ts` is `#lnkbr`'s.

## The day a second shelter goes live
The hook covers it with no further work: each mail is named by the host it was requested from, and no DNS changes. What is left is
only the two secrets and the dashboard registration above, done once per Supabase project (dev, UAT, production).
