# Microsoft (Outlook) sign-in beside Google

**2026-11-30, `#othsg`, branch `claude/microsoft-signin`.** Lutan, asked directly: *"Yes — investigate and build it"*.
Alternative file storage, which started as the same question, is a separate item (`#eqzfp`) and is not touched here.

## What was built

- **The provider is a checked choice, not a literal.** `src/lib/auth/sign-in-providers.ts` holds the one list
  (`google`, `azure`). `signInWithProvider()` in `src/app/login/actions.ts` reads the form's hidden `provider` field
  through `signInProvider()`; **anything unknown or absent is Google**, so a request built the old way behaves exactly
  as before. Google's request to Supabase is unchanged (`prompt=select_account`, measured below).
- **A second button, "Continue with Microsoft", under Google's**, on `/login` and `/login/request`, with a line saying
  which accounts it takes. Google's button stays first, same label, same place.
- **The Microsoft button is drawn only where the Azure provider is switched on.** Pressing it on a project without the
  provider ends on Supabase's raw JSON page *"Unsupported provider: provider is not enabled"* (measured on dev, below).
  Supabase publishes which providers are on at its public `/auth/v1/settings` (read with the public anon key), so
  `src/lib/auth/offered-providers.ts` reads that and the button appears **by itself** in each environment once the
  provider is enabled there. Nothing to deploy or configure per shelter. **Google is always drawn, whatever that read
  says or if it fails** — hiding the only way into production is never this code's call.
- **A failed flow names the company the person chose.** The callback URL may carry no query (#nxtqs), so the provider
  rides in an `auth_provider` cookie beside `auth_next` (same options: httpOnly, `/auth/callback`, ten minutes) and the
  callback picks `?error=google` or `?error=microsoft` from it. The cookie only picks a message.
- **Settings → Security → Access requests labels a Microsoft request** *"Signed in with Microsoft"* instead of
  misreading it as an email login.

## Which provider a person signs in with is NOT a permission

It decides which OAuth flow starts, which failure message shows, and the label on an access request. **Nothing reads it
to grant or deny anything**: no role, no card, no flag, no page, no button. A shelter on Microsoft and a shelter on
Google get identical access, decided by cards alone (`CLAUDE.md`). Whether the Microsoft *button* is drawn depends on
whether the provider **exists in this Supabase project**, which is configuration and reads nothing about the person.

## ADD a provider, NEVER edit or re-save the Google one

Google sign-in is the only way into production; no member of staff has a password. Supabase stores a provider's client
secret one-way (the Management API returns a digest), so **a wrong write to the Google provider cannot be undone by
putting the old value back** and locks the whole shelter out. Enabling Azure is a separate entry on the same dashboard
page: open Azure's entry, save Azure's entry, and do not open or save Google's. This stream wrote **no** auth
configuration on any project; both setup steps are Lutan's dashboard actions so the client secret never passes through a
chat, commit, PR or test plan.

## Can a Microsoft sign-in reach the second step (`aal2`)? — read, NOT established live

**By reading: yes, the same way a Google sign-in does.**

- Supabase's MFA guide defines `aal1` as a conventional sign-in, naming *social* sign-in among them, and `aal2` as
  additionally verified with a second factor such as a TOTP code; the token's `amr` records `oauth` for a social
  sign-in (https://supabase.com/docs/guides/auth/auth-mfa). The guide does not restrict MFA to password sign-ins.
- This app's second step (`src/lib/auth/two-step.ts`) asks Supabase for the session's assurance level and the user's
  TOTP factors. **It never reads how the person signed in.** It was measured on dev for a Google session: aal1, then a
  verified code raises the same session to aal2 (`scripts/check-two-step-session.mjs`, quoted in that file).
- `signedInWithPassword()` (`src/lib/auth/password-change.ts`) reads `amr` only to decide whether the forced password
  change applies; an `oauth` session from Microsoft is treated exactly as one from Google.
- The rule that a first authenticator needs another admin to open set-up
  (`2026-10-01-first-authenticator-needs-an-admin-to-open-it.md`) is per login, not per provider, and is unchanged.

**Not established:** a live Microsoft login stepping up to aal2. That needs Lutan's two setup steps and a Microsoft
account with an approved role, and is a `pending:` line on the test plan.

## Which providers are offered, and which are dismissed

**(a) Microsoft — OFFERED, personal AND work-or-school accounts.** Azure's "supported account types" setting is asked
for as *any organisational directory (multitenant) and personal Microsoft accounts*, with Supabase's *Azure Tenant URL*
left empty (the `common` endpoint). Reasons: a Thai shelter office on `@outlook.com`/`@hotmail.com` and one on a
Microsoft 365 tenant are both real, and choosing one tenant per customer would be a per-shelter setting nobody asked for.
Signing in creates an access request and nothing more, exactly as any Google account does today; an admin still has to
approve it with a role.
**One setting matters for safety: the `xms_edov` optional claim.** Supabase's Azure guide warns that Entra ID can send
unverified email domains in some cases and recommends `xms_edov` so Supabase Auth can tell whether the email is
verified (https://supabase.com/docs/guides/auth/social-login/auth-azure). This app links on verified email in two
places: Supabase's own identity linking (a verified Microsoft email equal to a staff member's Google email becomes the
same login, with that login's role), and the adopter scope (`src/lib/adopter/scope.ts`, `verifiedEmail()`). So Lutan's
registration step asks for the `email` and `xms_edov` optional claims. Whether a registration made today without it is
actually exposed is **not established**; the guide says most apps are not, and asking for the claim costs one setting.
Microsoft is also shown inside app browsers (LINE, Messenger), where Google is replaced by a notice: only Google is
known to refuse those browsers by policy. Whether Microsoft sign-in completes inside LINE's browser is **not established**.

**(b) An emailed sign-in link — NOT offered in this change; the strongest next candidate.** It needs no provider and
issues no password, which fits the no-passwords rule, and would cover a shelter on neither Google nor Microsoft.
Supabase enables email links by default, limited to one request per 60 seconds, links valid one hour
(https://supabase.com/docs/guides/auth/auth-email-passwordless). It is not added here because it is a different shape
(any address can ask for a link, so who receives sign-in email, and from which sender, needs deciding) and its deliverability
on the free plan's mail sending is **not established**. Raised for the planner to file as its own item.

**(c) Apple — DISMISSED.** Cheap to add, but Apple ID is not how a Thai shelter office runs its mail or documents, and
an Apple sign-in can hide the real address behind a relay, which defeats matching an access request to a person.

**(d) Passkeys — DISMISSED FOR NOW.** Supabase supports passkeys as a sign-in method but labels the support
*experimental*, with an API that *may change without notice*, behind a client opt-in (`experimental: { passkey: true }`,
supabase-js 2.105+; this repo has 2.116) and a dashboard switch (https://supabase.com/docs/guides/auth/passkeys).
Registering one needs an existing confirmed user, so it would sit beside Google or Microsoft, not replace them.
Whether a passkey can count as the second step (`aal2`) is **not established** — the MFA guide lists only TOTP and
phone. Revisit when Supabase marks it stable.

## Measured on dev, 2026-11-30 (headless Chrome, port 3001, signed out)

- `/login` and `/login/request` draw *Continue with Google* and **no** Microsoft button: dev's `/auth/v1/settings`
  reports `google: true, azure: false`.
- Pressing *Continue with Google* goes to `…/auth/v1/authorize?provider=google&redirect_to=http://localhost:3001/auth/callback&…&prompt=select_account`
  and lands on `accounts.google.com` — the same request as before this change. Cookies set: `auth_next=/residents`,
  `auth_provider=google`, both on `/auth/callback`.
- The same action with the hidden field set to `azure` asks Supabase for `provider=azure&scopes=email&prompt=select_account`
  and Supabase answers 400 *"provider is not enabled"*: the page the button gate keeps people away from.
  `auth_provider=azure` was set, and a failed return then shows *"Microsoft sign-in didn't complete."*
- A failed return after a Google attempt shows *"Google sign-in didn't complete."*, as before.
