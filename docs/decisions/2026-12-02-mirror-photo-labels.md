# Every photo box in the product content editor now says what it is for (#cprph)

**Decision:** the fault was an unlabelled box, not the press. The home page's hero photo box (page `home`, key `hero.photo`)
had no visible title, so it was indistinguishable from the next photo box by anything but scroll position.

**Checked, not changed:** `fd.set("page", page.id)` in `ProductContentMirror.tsx` sends the slot's own page, and the slot
construction in `product-mirror.ts` uses `cooper`/`photo` for Cooper. Neither was edited. A driven proof on dev (headless Chrome)
uploaded to the Home box and to Cooper's box; each page showed its own picture after a reload.

**What each box now says** (English and Thai, `admin.productAdmin.content`): `photoBoxHome` (top of the Home page) with help
`photoHomeHelp` (not Cooper's picture); `photoBoxFeature(name)` for each feature page; `photoBoxCooper`, whose help
(`cooperPhotoHelp`, already there) says uploading is what publishes his page.

**Not established:** nobody read the production row. That Cooper's picture sits in page `home`, `hero.photo` is what the rendering
code forces to be true, not something seen. No production probe was written.

**Hand-over for Lutan (production content, his):** open Product content, choose Home page, press Remove photograph under the first
box ("Picture box: the top of the Home page"), then choose Cooper's page and upload the picture in "Picture box: Cooper's
photograph". `#cprph` stays open until he has.
