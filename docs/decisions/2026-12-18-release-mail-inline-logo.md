# 2026-12-18: the live send binding carries inline images, and the release mail now sends the logo that way

Backlog `#rmaud` t7 asked whether `env.RELEASE_MAIL.send()` can carry an inline attachment at all. Lutan's answer of 2026-12-12
(inline the logo, do not render the mail as an image) therefore stands, and t8 (the decision for the case where it cannot) is closed
without asking him.

## How it was measured, and what each source is evidence OF
| Source | Says | Evidence about |
|---|---|---|
| Cloudflare docs, *Email Sending Workers API* (`developers.cloudflare.com/email-service/api/send-emails/workers-api/`, page "last updated Nov 30, 2026", **read 2026-12-18**) | `send()` takes an `EmailMessageBuilder` with `attachments?: Attachment[]`; `Attachment = { content: base64 string or binary, filename, type, disposition: "attachment" \| "inline", contentId? }`; 25 MiB message limit; `contentId` is "for inline attachments" | **the live binding** |
| `node_modules/miniflare` send_email worker (wrangler 4.153.0) | models the same `attachments`, `disposition: "inline"` and `contentId` | **the local simulator only**; it agrees with the docs, which is why field names are no longer unverified |
| `node_modules/@cloudflare` | no `workers-types` installed, so no types to read | nothing |

**Not done: no live send.** The brief allowed a UAT test send only if the documentation did not settle it. It does settle the field
names, so nothing was deployed or mailed. **What is therefore NOT proved: that an inline logo actually arrives and shows.** The first
UAT/Production major release that mails is that proof (`#rmaud` t10, now also checking the image shows).

## What was built
- `worker/release-mail.mjs`: the relay accepts an optional `inline` list (at most 3 images, `image/*`, about 512 KB each, base64) and
  passes it to `send()` as `attachments` with `disposition: "inline"`. No `inline` means the `send()` call is exactly as before.
- `scripts/lib/release-mail-inline.mjs`, called from `scripts/deploy.mjs` per mail: fetches the logo `<img>` URL (10 s limit), and on
  success swaps the `src` for `cid:logo@release-mail` and adds the image. **Any failure (not an image, too big, down) leaves the URL
  in place**, so a picture can never lose the mail.
- Nothing about who receives release mail or when it sends changed: `RELEASE_MAIL_ENV` must still be exactly UAT or Production.

## Known limit
The Worker must be deployed before a deploy run that sends `inline`, or the old relay ignores the field and the mail goes with the
`cid:` link broken. `deploy.mjs` deploys the Worker before it mails, so the order holds for a normal release.
