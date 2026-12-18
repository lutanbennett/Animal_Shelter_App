# 2026-12-18: release mail links its logo again; the inline (cid:) logo is retired (#rmaud t11)

**Lutan, 2026-12-18:** he does not want the logo as an attachment. An inline image arrives with a paperclip in Gmail, so the
inline route (#2482, `inlineLogo`) is no longer used by `scripts/deploy.mjs`.

## What was measured (live sends from a throwaway Worker, deleted afterwards, and the real UAT relay)
| Send | Result in Gmail |
|---|---|
| Part delivered at all | **Yes.** The 0.58.0 mail carried an `image/png` part. The earlier belief that the part "never arrived" was wrong. |
| `contentId` with `@`, content a base64 **string** | picture NOT shown |
| plain `contentId`, content a base64 **string** | picture NOT shown (also through the real UAT relay) |
| plain `contentId`, content raw **bytes** (ArrayBuffer or Uint8Array) | **shown** |
| linked `<img src=https://...>` | shown |
| Sender domain `lannacare.org` or `lannacareforanimals.org` | no difference |

So the Send Email binding mishandles a base64-string attachment and handles raw bytes. Not established: why. The mail's raw
headers could not be read (the Gmail connector gives no RAW for a message with parts).
One of my own readings was wrong on the way: a probe I called "inline2" was really a linked image (the probe Worker did not
have that mode yet; its 5 KB size showed it), so only the raw-bytes probe had shown an inline picture.

## What shipped
- `deploy.mjs` sends the logo as a linked image again, from the URL, which is edge-cached since #lgcch t1/t2 (0.07-0.1 s warm).
- The relay now hands `send()` raw bytes (and refuses a non-base64 `content`), so anyone using `inline` later gets a picture that shows.
  The `inline` field and `scripts/lib/release-mail-inline.mjs` stay, unused, with the content id changed to one without `@`
  (that part was not proved to matter; both changes are harmless).
## Not proved
That the next production release mail shows both pictures: no production release has mailed since. #rmaud t10 is the check.
