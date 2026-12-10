# 2026-12-10 — The offline banner probes the product icon, not one shelter's photograph (#lcalg)

`OfflineBanner` fetched `/lca-logo.jpg` with `HEAD` every 10 seconds while the banner was up, so every shelter's browser polled
Lanna's own photograph to test its connection. It now probes `/icon-192.png`.

**Why that file, of the three already public** (`/cooper-jaidee-icon.svg`, `/icon-192.png`, `/api/version`): it is the product's own
mark (the same one `layout.tsx` serves as the home-screen icon), a 5 KB static file with no server work, and it is in both
`PUBLIC_PATHS` and `LOCKED_PUBLIC_PATHS`, so it answers when a shelter's site is locked. `/api/version` runs a route handler for
every probe; the svg would also do, but the png is the file a phone already caches. `public-paths.ts` is untouched.

**Proved by driving headless Chrome (`playwright-core`) on dev:** the banner was forced up with an `offline` event while the
network was fine, so the browser's own `online` event could not clear it. After one probe interval the banner was gone and the only
probe request seen was `HEAD /icon-192.png` (no `/lca-logo` request).

**Task 1, what was and was not proved.** Drive IS connected for test-shelter-2 on dev (`shelter_drive_credentials`: `token_status ok`,
`staged false`), so the item's "needs Lutan" was already wrong (`353fc17a7`). Proved 2026-12-10: with no logo set, test-shelter-2's
share picture is `/cooper-jaidee-icon.svg` (the product mark) and its home page contains no `lca-logo.jpg`. **Not proved: the
logo-set image bytes.** Uploading through `/admin/website` in headless Chrome did not complete: the dev server (Turbopack) kept
reloading the page every few seconds ("HMR connected" / "Fast Refresh"), and with the reload loop stopped (websocket stubbed) the
page's file input accepted the file but the upload action never reached the server (no POST in the dev log), so hydration is the
suspect. This is the dev tooling, not the app; nothing was written to test-shelter-2. A next session should try a run where the page
settles (a quiet machine, or `--webpack`), then upload and read `/api/photos/<id>?w=1200`.
