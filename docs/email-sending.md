# Sending email

**All outgoing mail goes through Resend** (changed 2026-12-31, `docs/decisions/2026-12-31-one-mail-sender-resend.md`), from
one piece of code, `src/lib/resend-mail.ts`, on the verified domain `cooperjaidee.org`. Nobody's address has to be
approved first. Incoming mail (medical@ and bills@) is Cloudflare Email Routing, is not sending, and is unchanged.

| Mail | Who gets it | Sent from | Sender name | If refused, a person sees it |
|---|---|---|---|---|
| Release notes (major release) | product administrators; each shelter's admins | `releases@`, Worker | the shelter's; CooperJaidee for product notes | `deploy.mjs` prints `skipped  <address>: <reason>` |
| Trial ended | product administrators | `releases@`, Worker | CooperJaidee | System status, Scheduled jobs tile (retried every 15 minutes) |
| System alerts | product or shelter admins | `alerts@`, Worker | the shelter's | System status, Status alert mail tile (retried until one reaches someone) |
| Merch supplier orders | the supplier | `alerts@`, Worker | the shelter's | Scheduled jobs tile; the order stays queued for the next day |
| Sign-in and password | the person signing in | `noreply@` | the shelter's | the sign-in page says it failed |
| Adopter invitation | the adopter | `noreply@` | the shelter's | the screen that placed the animal says so |

**Limits (free plan): 100 emails a day and 3,000 a month, shared by every shelter and every environment.** The day
resets at midnight UTC (7 am in Thailand). Past it, Resend refuses and the places above show it. There is no counter
yet (`#omail` t2). Test logins on reserved domains (`.invalid` and the like) are never sent to.

**What switches mail on:** the `RESEND_API_KEY` secret, plus `RELEASE_MAIL_ENV` (`Test`, `UAT`, `Production`) and
`RELEASE_MAIL_FROM` for release and trial mail, or `STATUS_ALERT_FROM` for alerts and supplier mail. All vars are in
`wrangler.jsonc`. `node scripts/deploy.mjs` mails a major release by itself on production only; test and UAT need
`--mail`. `--no-mail` deploys without announcing.

The `send_email` bindings in `wrangler.jsonc` are now unused. They are removed once a release has proved Resend
(`#omail` t3).

---

## 2. Password reset: Resend SMTP for Supabase Auth

This closes the Deployment item *"Configure SMTP in the production Supabase
project before go-live"*. Everything below is dashboard work. No code reads
these values.

### 2a. The account (yours)

1. Sign up at resend.com with your own address. The free tier needs no card.
2. **Domains** → **Add Domain** → `lannacare.org`, region of your choice.

### 2b. DNS in Cloudflare

Choose **Manual setup** to see the records before anything changes. What
Resend asked for on 2026-09-23 (done, and live within minutes):

| Type | Name | Value | Notes |
|---|---|---|---|
| TXT | `resend._domainkey` | the DKIM key Resend shows (`p=MIGfMA…`) | |
| CNAME | `send` | `send.forge.rmta.net` | SPF and bounces, delegated to Resend. DNS only (grey cloud) |
| CNAME | `rsend` | `rsend.forge.rmta.net` | as above |
| TXT | `_dmarc` | `v=DMARC1; p=none;` *(optional)* | not added for `lannacare.org`. Safe to add, but only ever one `_dmarc` record |

All of them are on subdomains, so the root MX that Email Routing uses and the
root SPF record are untouched. Once the manual view shows the records, Resend's
**Auto configure / Go to Cloudflare** adds them through a Cloudflare consent
screen that lists them, which avoids copy mistakes with the DKIM key. Or add
each one by hand in Cloudflare → `lannacare.org` → **DNS** → **Add record**,
proxy **off**, TTL Auto. Then press **Verify** in Resend.

**Leave "Enable Receiving" off.** Receiving would want the root MX, which is
what forwards `lannacare.org` mail to Gmail.

**If Resend asks for an MX on the root (`@`) rather than on `send`, stop.**
That would take mail away from Email Routing's catch-all.

### 2c. An SMTP key

Resend → **API Keys** → **Create API key**, permission *Sending access*.
Until the domain verifies, the Domain list offers only *All domains*. That's
equivalent here, because the free account holds one domain. You see it once, and it goes straight into the
Supabase field below. It doesn't belong in any file in this repo.

**One key per Supabase project** (2026-11-08), so either can be revoked without stopping the other's mail:

| Resend key name | Used by | Note |
|---|---|---|
| `Supabase UAT` | **production** (`dbkodyyxxhtygxcxmfcu`) | Made 2026-09-23, when that database was still called UAT; the name is a leftover. **Do not delete it.** Rename it `Supabase production` if Resend offers a rename |
| `Supabase UAT (new project)` | UAT (`fsjagxmxjosauwmxwype`) | Made 2026-11-08 (`docs/uat-finalisation.md`, Part 4) |

**Sender names:** production's reset mail has said **"LCA System"** since 2026-10-29 (`#prx2t`, done and
ticked); the `Lanna Care UAT` in 2d below is what the table said in September, not production's state today.
UAT's own project uses `Lanna Care UAT`.

### 2d. Supabase: which fields go where

Supabase dashboard → the project behind `lannacare.org` (today
`dbkodyyxxhtygxcxmfcu`) → **Authentication** → **Emails** → **SMTP Settings**
→ **Enable custom SMTP**:

| Field | Value |
|---|---|
| Sender email | `noreply@lannacare.org` |
| Sender name | `Lanna Care UAT` |
| Host | `smtp.resend.com` |
| Port | `465` |
| Username | `resend` |
| Password | the API key from 2c |
| Minimum interval between emails | leave the default |

**Save.** Then, still under Authentication → **Rate Limits**: the email limit,
which Supabase keeps very low for its own mailer, can go up to a sensible
number (e.g. 30/hour). The **Reset password** template under **Emails** →
**Templates** can carry the shelter's name.

The dev project (`qxkmhwybjggxvsfxsxbd`) can keep Supabase's built-in mailer.
It is rate-limited but real, and dev has no users outside the team.

### 2e. Test it (passed 2026-09-23: Lutan received the reset mail)

1. Sign out of `lannacare.org`, then open **Forgot password?** and enter an
   address that has a login and that you can read.
2. The mail arrives from `Lanna Care UAT <noreply@lannacare.org>`, and its link
   lands on **Choose a new password**.
3. Resend → **Emails** shows it as *Delivered*. If it isn't there, Supabase
   never handed it over, so recheck 2d. If it's there but *Bounced*, recheck 2b.

---

## At the Production cutover (`lannacareforanimals.org`)

This is configuration and DNS. No code changes. The cutover item in
`docs/backlog.md` should:

1. Turn on Email Routing for `lannacareforanimals.org` (verified-address
   sends need nothing more), and verify admin addresses (1b).
   The production database has its own admins.
2. In `wrangler.jsonc`, the new `production` block gets `RELEASE_MAIL_ENV =
   "Production"`, `RELEASE_MAIL_FROM = releases@lannacareforanimals.org` and
   the `send_email` binding. The new `uat` block takes today's values (`UAT`,
   `releases@lannacare.org`). `scripts/deploy.mjs` `SITE_ORIGINS` gains `uat`,
   and production moves to the new host. `src/app/releases/page.tsx`
   `ENV_LABEL` gains the real `uat`.
3. For Supabase Auth on the new production project: Resend's free tier holds
   one domain. Either a second free Resend account for
   `lannacareforanimals.org` (the shelter's own Google account is the natural
   owner) or Resend's paid plan. Decide then, and repeat **2b–2e** with
   `Lanna Care` as the sender name.
