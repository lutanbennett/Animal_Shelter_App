# The three auth mail templates (#mhtml) — HANDED OVER, NOT INSTALLED

Reset, invite and the emailed sign-in link are rendered by **Supabase**, not by this app, from templates held in each
Supabase project. Nothing in this repository installs them. **This half of #mhtml is not done until Lutan pastes them.**

| Template in Supabase (Authentication → Emails → Templates) | File | Subject to set |
|---|---|---|
| Reset Password | `reset-password.html` | Reset your CooperJaidee password |
| Invite user | `invite.html` | You have been invited to CooperJaidee |
| Magic Link | `magic-link.html` | Your CooperJaidee sign-in link |

**Three projects, each pasted separately: dev, UAT, production** (three templates × three projects = nine pastes). Open the
template, paste the file's whole contents into the message body, set the subject, press Save. Change **only** these fields.

**Warning: do not touch anything else on those pages, and never write the auth configuration by API.** A wider write to the
auth config can drop the Google provider, which is the only way into production (`google-is-the-only-way-in`). A save in the
Templates screen changes the one template; that is the whole job.

Notes on what the templates can and cannot do:
- They use Supabase's own placeholders, `{{ .ConfirmationURL }}`, `{{ .Email }}` and `{{ .SiteURL }}`, so the same file serves all three
  projects. The logo is `{{ .SiteURL }}/icon-192.png`, a path made public in this PR (`src/lib/public-paths.ts`), so it shows
  only on an environment that has been deployed with this change; before that it is a blocked image and the mail still reads.
- A Supabase template has no plain-text part and cannot name the shelter, so these say CooperJaidee (the system) and the
  mail's sender name already carries the shelter. Naming the shelter would need user metadata set at invite time: not built.
- Each is about 2.3 KB, far under Gmail's 102 KB clip.
- The app's own mail (supplier orders, status alerts) uses the same look through `src/lib/mail-layout.ts`.

## Since the Send Email hook (#snam2, 2026-12-04)
The sign-in link and password reset are rendered by `POST /api/auth/send-email` in this repository **once the hook is registered**, and
they now use the same layout (`authMail()` + `renderMail()`, plain text included). Until the hook is registered in a project's
dashboard, Supabase still sends its own mail from the templates above, so pasting them is still the way to make the mail look right
**today**. **Invite** is not covered by the hook (it refuses any action but magiclink and recovery), so `invite.html` is needed even after
the hook is live.
