# 2026-12-18: #lgcch t4 - does a mail client's image proxy hit our logo once per image or once per recipient?

## 1. Does it still matter? Yes: most mail still links the logo by URL
Read 2026-12-18 (`grep -rn "cid:"` finds only `scripts/lib/release-mail-inline.mjs`; senders checked by reading them):

| Mail | Logo |
|---|---|
| Release mail (`scripts/deploy.mjs` via `release-mail-inline.mjs`, #2482) | **inline** `cid:`, URL fallback if the fetch fails |
| Supplier order email (`src/lib/merch/supplier-email.ts`) | by URL (`shelterMailLogoUrl`) |
| Status / alert mail (`src/lib/status/alerts.ts`) | by URL |
| Trial notice (`worker/trial-notice.mjs`) | by URL (`origin + MAIL_LOGO_PATH`) |
| Adopter invite, auth mail | go through `renderMail`; no `cid:` anywhere, so by URL whenever a logo is drawn |

So the origin can still be hit for every mail except release mail. t4 is not moot.

## 2. What documentation says (read 2026-12-18)
- Google Workspace admin help, "Set up an image URL proxy allowlist" (knowledge.workspace.google.com/admin/gmail/advanced/set-up-an-image-url-proxy-allowlist): Gmail serves message images through Google's proxy servers. That confirms the proxy exists; it does not say how often it fetches.
- Third-party mail-marketing write-ups (mailtester.com "Gmail Image Proxy Caching Explained"; dev.to/accreditly "Why your image won't update in Gmail...") say the proxy caches by URL and serves one copy to every viewer, so the origin sees roughly one fetch per image URL, not per recipient. **Not Google's own statement**, and sources disagree on whether it honours Cache-Control.

Conclusion: probably once per URL for Gmail, **not established**. Other clients (Apple Mail privacy protection, Outlook) differ and are unread.

## 3. What would settle it, and who
Cheap and safe: Lutan sends one test mail with a unique `?v=` on the logo URL to himself and a second Gmail address he controls (TEST/UAT, never production, never anyone else), opens both, and the origin log is read for `/api/shelter-logo` hits with that `v`. One hit = once per image; two = per recipient. Needs his inbox, so the send is his; and it only affects load on a logo that is now edge-cached (#lgcch t1/t2), so the payoff is small.

No mail was sent and nothing was built in this change.
