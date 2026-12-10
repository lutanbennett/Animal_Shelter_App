# 2026-12-10 — release mail and trial notice on the shared mail layout (#mhtml)

**Two callers moved onto `renderMail()` (`src/lib/mail-layout.ts`):**

1. **Release mail** — `src/lib/release-mail.ts` (`buildReleaseMail`), called by `scripts/deploy.mjs`, relayed by
   `worker/release-mail.mjs`. It takes a new optional fourth argument, `logoUrl`; deploy passes the product mark,
   `${SITE_ORIGINS[env]}${MAIL_LOGO_PATH}`.
2. **Trial notice** — `worker/trial-notice.mjs` (`trialMail`). It is a real mail (sent through the `RELEASE_MAIL`
   binding to the product administrators), not a non-mail.

**What the layout now gives them:** the name in the first line (the shelter's display name for the release mail;
`CooperJaidee` for the trial notice, since it goes to product administrators about a shelter, not from one), a logo, one
button (release mail: *All release notes*), and a plain-text part built from the same blocks. The layout gained one
backward-compatible flag, `plain` on a `list` block, so release notes and trial choices read as sentences, not bold headings.

**Logo.** Neither caller runs where `shelterMailLogoUrl()` can read the database (deploy runs on a laptop; the Worker holds
no per-shelter reads), so both use the product mark, which is the fallback half of the rule. **No second logo rule was
written and no website-state condition was added.** The trial notice draws the mark only when `STATUS_ALERT_SITE` names
the site, and without it draws no image, which the layout is built to tolerate.

**Proved by rendering:** `src/lib/release-mail.test.mjs` and `worker/trial-notice.test.mjs` render each mail and assert
the name leads the text, exactly one `<img>` with the expected address, exactly one link, notes escaped, and the plain
text stands alone. Existing assertions were kept except `endsWith(footer)`, which became `includes` because the layout
appends "Sent by … through CooperJaidee.".

**Deliberately not changed:** the wording of both mails, the subject lines, the Worker's `[UAT]`/`[Production]` labelling,
`mail-logo.ts`, the shelter-logo route, Supabase auth templates. Titles `Release notes` and `Trial ended: <name>` are new
only because the layout needs a title. Noticed for the planner: the comment in `mail-logo.ts` still says the website must be
open; the code no longer checks that.

**Not proved:** delivery in a real mail client. Lutan opening one delivered example of each is the item's remaining task.
