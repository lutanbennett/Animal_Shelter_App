# 2026-12-27: small pictures ask for small copies (#phfst t1)

A picture drawn small asks the photo route for a width (160 up to about 80 px on screen, 400 for tiles, 800 for a large panel).
`smallPhotoUrl()` does the same for a tile that only has the finished URL (bill and slip thumbnails). The link or tap
that opens the picture keeps the original. `productImageUrl()` now requires a width.

**Deliberately left on the original:**
- **Logos** (public header, home page, the logo card, Shelter Friends order and card): a width flattens a transparent logo
  onto black (`2026-11-21-logo-served-as-original.md`).
- **QR codes** (donation card, donate page, merch order): the same flattening would leave a transparent QR black on black
  and unscannable, and a JPEG copy softens its edges.
- **Full-size views:** the photo viewer, the meme page and its download, the bills inbox, document and receipt links.

Found, not fixed: the public home page's friend logos and `FriendCard` already ask for 400 and 160, so a transparent
friend logo would be flattened there.

`src/lib/small-pictures.test.mjs` fails if a named component goes back to no width.
