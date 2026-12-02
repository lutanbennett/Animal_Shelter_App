# The emailed sign-in link: built, and where it sits beside the OAuth buttons (#39ov2)

Date: 2026-12-01. Stream `signin-link-build`. Schema half: `0461` (PR #1990,
`docs/decisions/2026-12-01-signin-link-schema.md`). Delivery was measured the same day
(`docs/decisions/2026-12-01-signin-link-deliverability.md`).

## What a person sees

On a shelter that has ticked **Email me a sign-in link** under Settings → Sign-in buttons, the login page shows a small box
under the Google/Microsoft buttons: type your email, press **Email me a sign-in link**, get the same answer whoever you are,
and open the link **in the same browser** within an hour. It lands you signed in exactly as Google would, through the same
`/auth/callback` and its role check.

## 1. Where a non-OAuth sign-in lives in a list built for OAuth (the design question)

**Decision: a member of the shelter's CHOICE, not of the OAuth list.** `SIGN_IN_PROVIDERS` stays `["google", "azure"]`, and
a wider `SIGN_IN_CHOICES = [...SIGN_IN_PROVIDERS, "email"]` is what a shelter chooses from (`src/lib/auth/sign-in-providers.ts`).

The three options weighed:

- **A third member of `SIGN_IN_PROVIDERS`, with `oauthOptions()` taught to refuse it.** Rejected. `SIGN_IN_PROVIDERS` types
  `SignInProvider`, which flows into `signInWithOAuth({ provider })`, `PROVIDER_ERROR_CODE` and the provider cookie. Putting
  `email` there turns "never hand this to OAuth" from a compile-time fact into a runtime check every caller must remember. A
  refusal you must remember is the shape this codebase keeps removing.
- **A fully parallel concept (its own column, its own screen).** Rejected. Lutan's requirement is that a shelter turns it on and
  off *like the others*; a second setting would be a second thing to keep in step, and 0455's header already argues against a
  second mechanism for shelter settings.
- **Chosen: the shelter's choice widens; the OAuth list does not.** The column, the Settings screen, the save and
  `offeredFor()` already are "what this shelter offers", so `email` joins *them*. Everything that starts an OAuth flow still
  takes a `SignInProvider`, so the type system keeps `email` out of it.

Three rules set the link apart inside the choice, each enforced in two places:

1. **Opt-in.** `null` ("every provider") never includes it (`offeredFor`, `storedChoice`; `0461`'s comment). Every other
   provider is shown by default because the environment can say whether it is switched on (`/auth/v1/settings`). For the link
   the environment can only say email sign-in is enabled, not whether mail is actually relayed (custom SMTP is not in the public
   settings), so showing it by default would put a box that silently sends nothing on every shelter's page.
2. **Never the only door.** A choice must keep Google or Microsoft: `choiceRefusal` returns `noOAuth`, `0461`'s check refuses
   it, `shelterChoice` reads `{email}` as null, and `offeredFor`'s floor still draws Google. If the relay stops, nobody is
   locked out.
3. **Not a permission.** It decides whether a box is drawn and which message a failed link shows (`failedSignInCode`,
   `error=email_link`). No role read, card or flag is keyed on it, and `check-hard-coded-security.mjs` still prints
   `no coded security outside the Admin bypass`.

Known edge, accepted: the save's "do not hide your own button" guard reads only OAuth providers, because a password login and
a link login both report `email` as their provider in GoTrue and cannot be told apart. A saver who uses only the link can
untick it; Google is still drawn, and they can ask for a role-holder to tick it again.

## 2. The allow-list, and what `shouldCreateUser: false` does and does not cover

**What `shouldCreateUser: false` gives:** GoTrue refuses to mail an address with **no login at all** on the project, so the link
never creates an account. **What it does not cover:** an address that *has* a login but is not staff *at this shelter*: an
adopter's website account (no role, `docs/decisions/2026-11-13-adopter-portal-card-exception.md`), a login whose roles are all
at another shelter on the same project, or an archived person. Each of those would be mailed a working link by
`shouldCreateUser: false` alone. Their session would then meet the callback's role check, but a link sent is already a claim
that the address is welcome.

**So the allow-list is the staff record, as Lutan answered:** `mayReceiveSignInLink()` (`src/lib/auth/sign-in-link.ts`) is true
only for an address belonging to a login with an **unarchived `user_roles` row in the serving shelter** (`actingShelterId()`).
Any role counts; it names none, and what that login may do stays its cards'. It is a service-role read (the page is signed
out), recorded in `docs/hard-coded-security-registry.json` `serviceRoleSites`.

**It leaks nothing, by three means in `requestSignInLink()`:**

- **Same words.** Every address gets the one "if that address is on this shelter's staff records…" reply.
- **Same cookies.** `signInWithOtp` writes the PKCE verifier cookie *before* asking GoTrue. It is called for **every** address:
  an allowed one with its own address, any other with `no-such-login@example.invalid`, which GoTrue refuses without mailing
  anyone. Measured on dev: both get `auth_provider, locale, sb-…-auth-token-code-verifier`.
- **Same minimum time.** Every reply waits until at least 3 s have passed. Measured on dev: a staff address 3.96 s, a stranger
  3.98 s. **The residue:** an allowed address whose mail takes longer than 3 s to hand to the relay answers later than a
  stranger's. Supabase hands mail to SMTP inside the request, so this is real when the relay is slow. The floor can be raised.
  It cannot be removed without sending the mail after the response, which cannot set the verifier cookie.

## 3. The rate limit

**Resend free tier: 100 mails a day, 3,000 a month, per Resend account**, shared with password resets
(https://resend.com/docs/knowledge-base/account-quotas-and-limits, quoted in the deliverability decision). Supabase with custom
SMTP adds its own hourly email limit (default 30/hour, https://supabase.com/docs/guides/auth/auth-smtp); dev's built-in mailer
is 2 an hour.

**What happens at the limit, measured on dev 2026-12-01:** GoTrue answered `429 over_email_send_rate_limit`; the person saw the
same reply as always, and the server logged `[login.requestSignInLink] not mailed: 429 over_email_send_rate_limit`. **The
reply says the true, useful thing in advance** ("if it still hasn't come, the shelter's email allowance for today may be used
up: sign in another way, or ask your administrator"), because showing a "limit reached" error only to staff addresses would
tell a stranger which addresses are staff. **There is no retry**: the action calls GoTrue once and returns, so a failure spends
nothing further.

## 4. Both languages

The page, the reply and the new errors go through `en.ts`/`th.ts` (`login.signInLink`, `login.errors.emailSignInLink`,
`admin.signInButtons.email*`). **The mail itself is Supabase's own "Magic link" template, set per project in the dashboard; the
app cannot set it.** So its words live in the dictionaries too (`mailSubject`, `mailBody`, `mailButton`), and
`docs/email-templates/signin-link.html` is the template to paste, Thai first then English, one mail for either reader.
`src/lib/auth/sign-in-link-template.test.mjs` fails if the file and the dictionaries drift. **Pasting it is a dashboard change,
so on production it is Lutan's** (dev still sends Supabase's English default).

## 5. What is proven, and what is not

Proven on dev, driven with `playwright-core` (`scripts/lib/driven-session.mjs` for the admin step): the Settings tick saves
`{google,azure,email}`; an email-only choice is refused with its message; a staff address and a stranger get the same reply,
cookies and time; a stranger causes no send; the 429 path; and the pressed link signing a staff member in (test plan §4).

**Not proven, and not this stream's to prove:**

- **Production.** Nobody has seen this on production. No shelter there has ticked it, and production's Magic link template is
  Supabase's English default until Lutan pastes the bilingual one. Production's custom SMTP is already Resend (password resets
  use it, `docs/email-sending.md`), so no relay set-up is needed, but that it carries *this* mail is unmeasured.
- **Outlook/Hotmail and the `lannacare.org` catch-all**: the item's readings, not the build's
  (`docs/decisions/2026-12-01-signin-link-deliverability.md`).
- **Dev's redirect allow-list has no `localhost:3019/auth/callback`**, so on dev GoTrue sent the pressed link back to its Site
  URL with the `?code=`, and the proof carried that code to this port's `/auth/callback` in the same browser. Everything after
  GoTrue's redirect is the real path; the redirect target is dashboard configuration, and production's allow-list already has
  its own `/auth/callback`.

## 6. A finding about another item (for the planner to file)

**Microsoft sign-in (`#othsg`) now looks optional for the case that motivated it.** A shelter whose staff use Outlook or a work
mailbox can sign in with the link instead, with no Microsoft tenant and no account sign-up. Microsoft still adds something only
if a shelter wants single sign-on with Microsoft's own security (their 2-step, their account recovery) rather than its mailbox.
That may change what the Entra tenant is worth. Not acted on here.

## 7. The sender, checked against Lutan's requirement (2026-12-02, added at rescue)

**His requirement: the mail comes FROM `cooperjaidee.org`, never Supabase's own sender.** The code here does not choose a
sender: `requestSignInLink` calls `signInWithOtp`, and the From address is the Supabase project's own SMTP setting, so the
code can neither satisfy nor break the requirement. It cannot fall back to Supabase's sender by itself, but a project with no
custom SMTP would, so the requirement is met only by configuration: Resend as custom SMTP sending as
`noreply@cooperjaidee.org`, settled by `2026-12-02-signin-mail-sender-cooperjaidee.md` (PR #2005, free). Its DNS records are
Lutan's and are not yet added, and no project has been switched over. **So nothing can send as `cooperjaidee.org` yet, and
the email choice must stay unticked on every shelter until the records are verified and the SMTP setting is changed.**
No code change was needed.

**Who may receive a link** was decided by Lutan on 2026-12-01 (section 2): only an address on a staff record in that shelter.
A shared inbox several people read stays the awkward case; it is not solved here, and anyone who reads that inbox can sign in.
