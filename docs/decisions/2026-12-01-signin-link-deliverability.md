# An emailed sign-in link: measured, and the verdict is build (#39ov2)

Date: 2026-12-01. Stream `signin-link-deliverability`. Nothing was built in this PR.

## Step zero

Not built. `src/lib/auth/sign-in-providers.ts` knows only `google` and `azure`; nothing under `src/app/login/` or
`src/lib/auth/` calls `signInWithOtp`, and `git log -S signInWithOtp` finds no code commit.

## Who may receive a link (already answered)

Lutan, 2026-12-01: only an address already on a staff record in that shelter. So the link opens no new way in.

## The relay, and its free-tier limits from source

The path this feature would use is **Supabase Auth's own mailer, configured with custom SMTP to Resend**
(`smtp.resend.com`, sender `noreply@lannacare.org`), exactly as password reset already is (`docs/email-sending.md` §2).
UAT and production each already have their own Resend key.

- Resend, https://resend.com/docs/knowledge-base/account-quotas-and-limits: *"daily email quota of 100 emails/day and
  3,000 emails/month"*; *"up to 3 verified domains"*; 10 requests per second per team. At the limit: *"the API returns a
  `429` error with `daily_quota_exceeded` or `monthly_quota_exceeded`. Resend doesn't queue or retry that email."*
  The daily quota resets at midnight UTC (07:00 in Thailand). The quota counts sent and received mail together.
- Supabase, https://supabase.com/docs/guides/auth/auth-smtp: the built-in mailer *"is not meant for production use"*,
  sends 2 per hour and only to team addresses. With custom SMTP the default is *"30 messages per hour"*, adjustable
  under Authentication → Rate Limits.

**What that means here.** One shelter's staff signing in a few times a day is a few dozen mails at most, well under
100/day. At the limit a person simply gets no mail and nothing tells them why, so the build must say "if no mail
arrives within a few minutes, ask an admin" and must not be the only way in. Free, no card: the zero-cost rule holds.
One caution for later: the 100/day is **per Resend account**, shared by every shelter and by password resets on that
account. Several busy shelters on one account would need a second free account per domain, the same pattern
`docs/email-sending.md` already records for the production cutover.

## Measurements

| Mailbox | Sent (UTC) | Result |
|---|---|---|
| Lutan's own Gmail | 2026-12-01 14:40:57 | **Inbox, not spam**, Gmail timestamp 14:41:00 (about 3 s). From `Lanna Care UAT <noreply@lannacare.org>`. Read back through the Gmail connector: labels `INBOX`, `UNREAD` |
| `lannacare.org` catch-all | 2026-12-01 14:41:00 | **Not measured.** UAT refused: `otp_disabled`, "Signups not allowed for otp", because no UAT login exists on a `lannacare.org` address, and a send with `create_user:false` is what the feature would use. Creating a throwaway UAT login to receive it was refused by this session's safety check, and was not worked around |
| Outlook / Hotmail | — | **Not measured.** No such mailbox exists |

Sent from UAT (`fsjagxmxjosauwmxwype`) with `POST /auth/v1/otp`, the request `signInWithOtp` makes, so the template,
the relay and the sender are the real ones. Only the one address above was mailed.

**To close the two missing readings:** an Outlook.com or Hotmail mailbox of Lutan's own (one free sign-up, his hands),
and a UAT login on one `lannacare.org` address (which the catch-all forwards to his Gmail). Then send one link to each
the same way. Neither blocks the build: Gmail is the mailbox most staff use, and the build's own test plan can take
both readings on UAT before it reaches production.

**The link in that mail does not sign anyone in today, and that is expected** (Lutan pressed it, 2026-12-01). It
goes to Supabase's `/auth/v1/verify` with `redirect_to` set to UAT's bare site address, and the app has no code that
finishes an emailed-link sign-in: that handling is the build. This measurement covers delivery only. The build must
send `emailRedirectTo` to the app's existing `/auth/callback`, and its own test plan must prove a pressed link
signs in.

## Verdict: build

The mail arrives in the inbox in seconds, through a relay that is already configured and free. The build is a
separate stream, and its shape is:

- An allow-list against the staff record of that shelter, never a role name and never a sign-in method.
- `signInWithOtp({ email, options: { shouldCreateUser: false } })` behind a new entry in the existing seam
  (`SIGN_IN_PROVIDERS`, `offeredSignInProviders()`), so a shelter turns it on as it does Microsoft.
- No new permission concept. How someone signed in decides nothing (#othsg); cards alone decide access.
- The email provider is already enabled on UAT; production's Auth settings need checking before deploy, without
  touching the Google provider.

## A finding about another item (for the planner)

If the emailed link ships, Microsoft sign-in (#othsg, waiting on a Microsoft tenant) becomes optional: an Outlook user
could sign in by link instead. That may change how much the Entra trial is worth.
