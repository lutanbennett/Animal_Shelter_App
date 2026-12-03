# The product's own pictures come from `/platform/photo/<id>`, not `/api/photos/<id>` (#hrosb)

**Fault, seen in a browser on production 2026-12-02:** the hero on `/platform/about` is `/api/photos/<id>`, which 307s to `/login` for a signed-out visitor, so the people the page is written for met an empty bordered box.

**Cause (read, then reproduced on dev with `x-public-site: locked`):** the photo route already serves a product photo to anyone (`is_public_drive_file` knows `public_platform_content`, 0441). What refuses is the proxy: while the shelter's site is locked, `/api/photos/` is deliberately NOT a public path (`LOCKED_PUBLIC_PATH_PREFIXES`), because it also serves residents. The product pages were put on the locked list; their pictures were not.

**Choice: neither "static assets" nor "open the photo route".**
- Not static: the pictures are uploaded by a product administrator on the console's content screen (0441, `platform_content.drive_file_id`) and Lutan changes them without a deploy. Static files would remove that screen's purpose.
- Not widening `/api/photos/`: it serves residents.
- So: a narrow doorway `src/app/platform/photo/[fileId]/route.ts`, public in both states, that answers only an id listed in `public_platform_content` (404 for any other id, resident photos included) and then delegates to the photo route for bytes and caching. `/api/photos/` and the construction gate (#pl7aq) are unchanged. The three product pages build the URL with `productImageUrl()`.

**Resident-photo proof (dev, locked, signed out, `curl -H "x-public-site: locked"`):**
- product hero id `/api/photos/<id>` → 307 to /login (the fault); `/platform/photo/<id>` → 200 image/png; `?w=400` → 200.
- Cooper's picture `/platform/photo/<id>` → 200 image/png.
- a non-public attachment id (an internal file, standing in for a resident photo): `/platform/photo/<id>` → 404 JSON; `/api/photos/<id>` → 307 to /login. Refused both ways.

**Image inventory** (all `next/image` from `productPhotoId`; `unoptimized: true`, so the URL is the source):
| Page | Image | Source now | Signed out |
|---|---|---|---|
| /platform/about | hero (`home` `hero.photo`) | /platform/photo/<id> (was /api/photos) | 200 |
| /platform/cooper | Cooper (`cooper` `photo`) | /platform/photo/<id> (was /api/photos) | 200 |
| /platform/features/[slug] | per-feature photo, if set | /platform/photo/<id> (was /api/photos) | route proven; none set on dev |
| /platform/faq, /platform/enquire | none | – | n/a |
| /platform/content (staff console) | previews | /api/photos, signed in only | unchanged, correct |
Logo, icon and lockup are static files and were never affected.

**Still true of production:** nothing changes until Lutan deploys. No new asset is owed: the pictures are already uploaded there (he saw the box). Search closure of the product site is by design.
