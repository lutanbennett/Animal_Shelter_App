# The tag host: tg.<platform domain>/<number>/e|r/<code> serves a scan with no sign-in (#tgdom)

**Decided with Lutan, 2026-12-10**, in conversation. Companion to `2026-12-10-shelter-number-for-tag-addresses.md` (0513).

**What a scan does now.** A QR code or card opens `https://tg.cooperjaidee.org/<shelter number>/e/<code>` or `/r/<code>`. Printed in full:
`https://tg.cooperjaidee.org/1/e/E12` (35 characters, shorter than the old `https://lanna.cooperjaidee.org/e/E12`, 36), and a card
`https://tg.cooperjaidee.org/1/r/R-0042`. The shelter is in the path, the host is the product's, so it survives a shelter changing its
own domain.

**No show/hide setting.** Lutan: the physical tag or card in someone's hand is the permission. So `worker/tag-host.mjs` sends
`x-public-site: open` for these pages and no other: the shelter's website lock does not apply to a scan.

**What a stranger sees: exactly what they saw before, and not one field more.** The pages are the same files (`src/app/e/[id]`, `src/app/r/[code]`)
reading the same views (`public_enclosures`, `public_resident_cards`, public stories). What changed is who may *reach* them: before, a shelter
with its website locked or off sent a scanner to a sign-in page; now a scanner sees these two pages. That is the reveal, and it is
Lutan's decision above. Everything behind them is unchanged.

**The tag host serves nothing else.** Any other path on it is a 404 in the Worker (the app never sees it), and the only extra path is
`/<number>/api/photos/<id>` for the picture on the page, whose own rule (`is_public_drive_file`) is unchanged. So it cannot be used to browse a
locked website. The site header and footer are left off on the tag host (their links point at pages it does not serve).

**Staff.** No session exists on the tag host, so a scan there shows the public page and the existing "staff, sign in" link, now an absolute
link to the shelter's own address (`getShareOrigin()`), which signs in and lands on the full record. One tap, not automatic.

**Removed:** the proxy's redirect of a scan from the platform host to the shelter's own address (`ownAddressFor`, `forwardHost`, #hredr). No tags
are in the field, so nothing needs it. Scans on a shelter's own address still work as before.

**What is not proved:** the Worker half runs only in Cloudflare, so on dev I proved the Worker with unit tests (`worker/tag-host.test.mjs`) and
the pages as a stranger on the shelter's own address, not the tag host itself.

**Deploy, in this order, and who:** (1) Lutan: add `tg.cooperjaidee.org` as a Worker route/custom domain in Cloudflare for production (a
`*.cooperjaidee.org` wildcard may already cover it); (2) the Worker and app deploy, the production one is Lutan's; (3) only then print.
`tagHostFor()` derives `tg.<PLATFORM_HOST>`, so test and UAT use `tg.cooperjaidee-test.lannacare.org` and `tg.cooperjaidee-uat.lannacare.org`.
