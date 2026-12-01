# A LINE QR code on the public site (#8dfud, half a)

**Date:** 2026-12-01 · **Branch:** `claude/linefooter-qr`

## What was built

A QR code for the shelter's LINE link, drawn on the server from `lineLink()`
(`src/lib/site/content.ts`), so a visitor can scan it instead of typing the id.

- **Where it shows:** under *"LINE: @…"* in the public footer's Contact column
  (`src/app/adopt/PublicFooter.tsx`), and under the *Talk to us* buttons in the
  phone menu (`src/app/adopt/PublicHeader.tsx` passes it into `PublicNav.tsx`'s
  `talk.qr` as an already-rendered element).
- **When `contact_line` is empty it draws nothing**, exactly as the footer's LINE
  line does, because `lineQrPath()` returns null whenever `lineLink()` does. That
  is production's state today, and it is why this can ship before the Director
  has given an id.
- **What the Director still supplies:** the LINE id itself, on Management →
  Website → Contact & settings. The code is correct the moment she saves it; there
  is nothing further to build.

Half (b), `contact_address_th`, shipped in `0237_trust_block.sql` and was not
touched.

## The renderer: a dependency, `qrcode-generator` 2.0.4

Pinned exactly. MIT licence, no dependencies of its own, pure JavaScript, ships
its own types. 555 KB unpacked on disk, but only the encoder runs, on the server;
**no QR code is sent to the browser as JavaScript** — the page receives a plain
`<svg>` with one `<path>`.

Why not hand-drawn: a correct QR encoder needs Reed–Solomon error correction,
mask selection and version sizing. Writing that by hand would be a few hundred
lines of code nobody here can review by eye, to save one small, widely used,
dependency-free package. Doing it by hand is the riskier option.

Why not a QR image service: a public page that fetches its QR from someone
else's server tells that server who is visiting the shelter's site.

**Error correction level M** (recovers ~15% damage): survives a smudged screen
or a slightly blurred print, and keeps a LINE link a small code (29×29 for an
`@id`). The SVG draws its own white background and the four-module quiet zone
scanners need, so it scans on the dark footer.

`lineQrPath()` lives in its own `.ts` file (`src/lib/site/line-qr-path.ts`) so
the node test runner can load it; the component is `src/lib/site/line-qr.tsx`.

## Access

A QR code is a read of a value already printed beside it on a public page, so it
has no card gate, as the LINE line itself has none. The Website settings field
it reads is behind the existing `canEdit` / website cards on that page; nothing
about that changed.

## Release note

None in this PR: the public site is still locked to visitors on production
(`#pl7aq`) and the code shows nothing until the Director enters an id, so a note
would promise something nobody can see yet
(`docs/decisions/2026-10-11-release-note-truth-rule.md`).
