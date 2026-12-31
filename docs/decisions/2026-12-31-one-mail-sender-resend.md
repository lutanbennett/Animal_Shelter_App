# All outgoing mail goes through Resend, from one module (#omail t1)

**Decided by Lutan, 2026-12-30** (the item), and confirmed in chat 2026-12-31 after he asked why not move everything to
Cloudflare instead: *"Ok move it all to resend"*. The comparison he was given: Cloudflare's free plan sends only to
addresses verified by hand, and anyone else needs paid Workers; Resend free needs only the domain verified, and is
limited to 100 a day and 3,000 a month.

## What was built

- `src/lib/resend-mail.ts` is the only code that calls Resend. It imports nothing through `@/` and reads no
  environment, so the Worker's modules and the app share it. It never throws.
- All mail is from an address on `cooperjaidee.org`. A shelter's mail is named `<shelter> (via CooperJaidee)`; mail to
  product administrators about the platform (product release notes, trial ended) is named `CooperJaidee`.
- A refusal is recorded where a person looks: the table in `docs/email-sending.md`. Supplier orders needed a change:
  the route answered 207 for a refused send, which the scheduled-job record reads as healthy, so it now answers 502
  with the reason.
- A spent day or month is not retried; only the per-second limit is, once.
- Reserved test domains (`.invalid`, `.test`, `.example`) are never sent to: dev's test logins would spend the shared
  allowance and bounce against the domain.
- Test can now send (`RELEASE_MAIL_ENV = "Test"`), so each kind can be proved there. `deploy.mjs` announces a release
  by itself on production only; test and UAT need `--mail`.

## Open questions from the brief

- **Refused or over the limit:** answered above. No counter or early warning yet; that is `#omail` t2.
- **The Cloudflare send bindings: left in place, unused.** Removing them after a release has proved Resend is `#omail`
  t3, already written. The dictionaries' and facts' word "binding" for release mail now means the key.

## Proof on test, 2026-12-31, and what it showed

- Release notes, a test alert, four trial notices and a supplier order were sent from test.lannacare.org's Worker and
  read in a real Gmail inbox (quoted in `docs/test-plans/omail-resend.md`).
- **Each Resend send is one Worker subrequest (the free plan allows 50 a run).** The 15-minute run already uses 42 to
  45. The 11:15 UTC run, which carried a test alert and a first trial notice together, never reported its stages; most
  likely it ran out. Nothing was lost: the next run sent the rest. Resend's batch endpoint (one subrequest for many
  mails) is the fix if it happens again. Not built here.
- **A release on production is a handful of mails** (product administrators, plus each shelter's admins), far under
  100 a day. **One change in who receives:** Cloudflare skipped Lanna's own Admin address as unverified on every
  release; Resend will deliver to it.
