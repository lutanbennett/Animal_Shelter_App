# Sign-in mail FROM cooperjaidee.org: it can be done, free (#39ov2, sender half)

Date: 2026-12-02. Stream `signin-mail-sender`. Nothing was built, sent or changed; no mail was sent from any sender.

## Verdict

**The requirement can be met: Resend (already this project's relay) behind Supabase Auth's custom SMTP, sending as
`noreply@cooperjaidee.org`, needing three DNS records on a subdomain, at no cost.**

## His requirement, verbatim (2026-12-02)

*"there was a hard requirement that it must be an email from cooperjaidee.org not supabase"* and, on failure,
*"If that is not achievable then we make a decision that the requirement cannot be met"*. Supabase's own sender
is therefore not a fallback.

## Step zero

- Not already configured for `cooperjaidee.org`: checked over public DNS-over-HTTPS on 2026-12-02. The zone (Cloudflare nameservers)
  has **no MX, no SPF, no DMARC, no `resend._domainkey`, nothing on `send.`**; its only TXT is a Google site verification.
  So there is no Email Routing on it to disturb, and no existing mail on it at all.
- The project **already sends through a relay**: Resend, via Supabase custom SMTP, for password reset and the emailed link
  (`docs/email-sending.md` section 2, `docs/decisions/2026-12-01-signin-link-deliverability.md`). Worker release and
  status-alert mail uses Cloudflare's `send_email` binding, which only reaches verified addresses and is not usable here.
- No code in this PR; `src/lib/auth/sign-in-providers.ts` is untouched.

## Relays priced against "free for this use"

| Relay | Custom sending domain on free | Volume | Becomes paid / expires? | Status |
|---|---|---|---|---|
| **Resend** (chosen) | Yes, up to 3 verified domains | 100/day, 3,000/month; sent and received both count; daily reset at midnight UTC | Pricing page calls it a free-forever plan with no trial | Read from resend.com docs and pricing 2026-12-02. Whether signup needs a card: not established from the page (this project's account already exists) |
| Cloudflare Email Service / `send_email` | Verified destinations only | n/a | Mailing arbitrary addresses needs Workers Paid ($5/month) | Rejected: breaks zero cost (`docs/email-sending.md`); a sign-in link must reach any staff address |
| Supabase built-in mailer | No: sender is Supabase | 2/hour, team addresses only, "not meant for production" | n/a | Fails the requirement and the volume |
| Other relays (Brevo, Mailgun, SendGrid, Postmark, etc.) | Not established | Not established | Not established | Not researched: Resend already meets every condition, is configured on both projects, and adding a second relay is more to keep in step |

Caveat: the 100/day is per Resend account, shared by password resets and every shelter on that account. Fine for one
shelter's staff; a second free account is the known remedy.

## DNS records for `cooperjaidee.org` (his: Cloudflare dashboard, zone `cooperjaidee.org`)

Resend shows the exact values when the domain is added, so the DKIM key and the region-specific hosts cannot be written here
honestly. The shape, from Resend's current setup and the earlier `lannacare.org` run (`docs/email-sending.md` 2b), all on
subdomains, proxy OFF (grey cloud):

| Type | Name | Value | Purpose |
|---|---|---|---|
| TXT | `resend._domainkey` | the `p=...` DKIM key Resend shows | signs the mail as cooperjaidee.org |
| MX | `send` | the feedback host Resend shows, priority 10 | bounce handling (Resend's own SES return path) |
| TXT | `send` | `v=spf1 include:<host Resend shows> ~all` | SPF for the return path |
| TXT | `_dmarc` (optional, recommended) | `v=DMARC1; p=none;` | policy; only one `_dmarc` record may exist |

(Older Resend runs offered CNAMEs `send` and `rsend` instead of MX+TXT; copy whatever its Manual setup lists.)
**Leave "Enable Receiving" off.** Nothing here touches the root: the root has no MX today, so nothing forwards and nothing can
stop forwarding. If the domain later gets Email Routing, its root MX and root SPF coexist with these `send` records.
Steps for him: Resend, Domains, Add Domain `cooperjaidee.org`; add the records; press Verify; create a key named
`Supabase <environment> cooperjaidee` with Sending access. The key goes straight into Supabase, never into this repo.
Check first that the Resend account that will hold it has fewer than 3 domains: which account holds which domain is not established.

## Supabase finding (read only, nothing changed)

Custom SMTP is a per-project setting under Authentication, Emails, SMTP Settings (`/dashboard/project/_/auth/smtp`; it is also
in the Management API config/auth). Supabase's page does not state plan tiers, but this project's production and UAT projects
already run custom SMTP to Resend (password reset delivered 2026-09-23; the link mail arrived 2026-12-01), so it works on the plans in use.
Saving it applies a 30/hour limit, adjustable under Rate Limits. **Whoever changes it must only edit the SMTP sender fields**
(`noreply@cooperjaidee.org`, host `smtp.resend.com`, port 465, user `resend`): a write that replaces the auth config wholesale
can drop the Google provider and lock the shelter out. Caution: those SMTP fields are project-wide, so changing them also
changes the sender of password-reset mail on that project. Which project's sender should be cooperjaidee.org (the platform
front door versus each shelter's own domain) is for the build to settle.

## Deliverability: not measured, on purpose

The sender does not exist until the records are in and Resend verifies. A reading from any other sender would measure nothing
and breach his instruction. After he adds the records, send one link each to a Gmail address, an Outlook/Hotmail address and one
domain-hosted address that he controls, from the real sender only.

## What the build half does next

1. He adds the domain and records; Claude reads Resend's verified state, never the key.
2. Set the SMTP sender in Supabase (his or a guarded read-modify-write of the SMTP fields only).
3. Build the verify path and the email entry in the existing seam (`SIGN_IN_PROVIDERS`), `emailRedirectTo` to `/auth/callback`.
4. Measure the three mailboxes, then enable per shelter; do not enable it anywhere to "see if it arrives" before the sender is verified.
