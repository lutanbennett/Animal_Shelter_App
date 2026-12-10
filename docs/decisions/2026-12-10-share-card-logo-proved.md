# 2026-12-10: the share card's logo is proved with real bytes, and now goes through `/api/shelter-logo` (`#lcalg`)

## How the logo was set on `test-shelter-2` (dev)
**Through the real form**, `/admin/website` → Shelter logo → Upload logo, driven in headless Chrome as `test-shelter-2`'s Admin (`scripts/lib/driven-session.mjs`).
So "the upload form works" **and** "the logo is served" are both shown, not only the second.
Two things the 2026-12-10 morning run (`#2256`) did not have: the page did settle (no Turbopack reload loop this time), and the file went in by clicking
"Upload logo" and answering the **file chooser** (`page.waitForEvent("filechooser")`), not by `setInputFiles` on the hidden input, which sent no POST.
The dev server also needs `DRIVE_CREDENTIALS_KEY`; a new worktree's `.env.local` lacks it, so the first press said "Photo storage is not connected".
Lutan agreed in chat that the key be passed to the dev server as a process variable from the main checkout's dev `.env.local` (never printed or committed).
The image was a plain 400x400 magenta PNG with "TS2 LOGO" text (8,095 bytes), made in the browser, so it cannot be mistaken for Lanna's or the product's.
`site_content.logo_drive_file_id` for `test-shelter-2` read back as `1jC0QDKz…`; `Logo updated.` showed after the press.

## The bytes, signed out (plain `curl`, no cookie)
| URL | site open | site locked |
|---|---|---|
| `/api/photos/<id>?w=1200` | 200 `image/png`, 8,467 bytes, PNG magic | **307 to `/login?next=…`** |
| `/api/shelter-logo?w=1200` | 200 `image/png`, 8,467 bytes (400x400 PNG) | 200 `image/png`, 8,467 bytes |
| `/api/shelter-logo` | 200 `image/png`, 8,095 bytes (the original) | 200 `image/png`, 8,095 bytes |
Never a 200 carrying `text/html`. The 1200 rendition is Drive's own (a 400px source is not upscaled), as `2026-11-21-shelter-logo-driven-proof.md` found.

## Deliverable 5: the share card now points at `/api/shelter-logo`
The suspicion held: **a locked shelter's `/api/photos/<id>?w=1200` redirects to sign-in, and Facebook, LINE and Slack are always signed out**, so the card's picture would not load.
`/api/shelter-logo` can give the 1200 size (`servePhoto` reads `?w=` from the request it is handed). So `shareCard`'s logo (`defaultShareImage` and the JSON-LD `logo`/`image`)
is now `/api/shelter-logo?w=1200&v=<file id>`; `v` is only a cache key, the route takes no file id. The hero photo is unchanged (`/api/photos/`, a different rule).
Lutan's rule of 2026-12-09, *"If we have a shelter logo it needs to be used"*, covers a share card as much as a sign-in page.
Read back from the open page: `og:image` and `twitter:image` both carry that URL, and fetching it signed out under `x-public-site: locked` gave the image above.
**Not shown:** the locked home page itself emits no `og:image` meta at all (it is the minimal locked page), so for a locked shelter the card change matters only for pages that are public while locked; the route being reachable is what it needed.

## The three-way rule, same run (one dev server per shelter via `DEV_SHELTER_ID`)
- `test-shelter-2` (logo set): `og:image` = its own `/api/shelter-logo?w=1200&v=1jC0QDKz…`, serves its own PNG.
- A shelter with a different logo (`ab3ecaac…`, `v=1Xh7pjXy…`): `og:image` names its own id, serves a different 178,759-byte PNG, and the page contains no `1jC0QDKz…`.
- A shelter with none (`508f26cf…`): `og:image` = `/cooper-jaidee-icon.svg` (200 `image/svg+xml`, 485 bytes), `/api/shelter-logo` there is **404**, and no other shelter's id appears.
So: own logo, else the product mark, **never another shelter's**.

## What was NOT proved
- A real Facebook/LINE fetch of a shared link (needs a deployed, public host).
- Production: nothing was run against it; Lanna's production logo is a separate matter (`#mlogo`).
- The `/api/photos/` 307 and the route were read on `next dev`, not on the Worker or the Pi.
The test file left on dev: one image in `test-shelter-2`'s Drive and its `logo_drive_file_id` (dev data is disposable).
