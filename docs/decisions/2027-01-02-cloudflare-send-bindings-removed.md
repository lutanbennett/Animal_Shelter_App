# The Cloudflare send bindings are removed (#omail t3)

Follows `2026-12-31-one-mail-sender-resend.md`, which left them in place until a release had proved Resend. Release
0.65.0 was that release.

- Removed: the `send_email` blocks in all three environments of `wrangler.jsonc` (`STATUS_ALERT_MAIL` on test and
  production, `RELEASE_MAIL` on UAT and production). No code read either.
- Not touched: incoming mail (Email Routing rules and the Worker's `email()` handler), which needs no binding.
- The "At the Production cutover" section of `docs/email-sending.md` is deleted: the cutover happened on 2026-11-05 and
  the section described Cloudflare sending.
- Dated records that mention the bindings (`docs/decisions.md`, the architecture review, as-built) are left as written.
- The `send_email` pattern in `scripts/lib/scheduled-jobs.mjs` stays: it only recognises code that sends mail.

**To undo:** restore the blocks from git. Nothing on Cloudflare's side was deleted, and the verified destination
addresses are left as they are.
