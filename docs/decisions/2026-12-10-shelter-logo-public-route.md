# 2026-12-10: a shelter's own logo has its own public route (`#mlogo`)

**Lutan, 2026-12-09:** *"If we have a shelter logo it needs to be used, otherwise it falls back to product logo"*; the open-website gate was *"not a prerequisite"*.

## What it is
`GET /api/shelter-logo` (`src/app/api/shelter-logo/route.ts`). It takes **no file id**. It reads the shelter from the request (`actingShelterId()`), reads that shelter's `site_content.logo_drive_file_id`, and hands that one file to `servePhoto()`. Listed in **both** `PUBLIC_PATHS` and `LOCKED_PUBLIC_PATHS` (exact path only; `/api/shelter-logoz` is not public).

## What it refuses
Every other Drive file: there is nowhere to name one. No shelter on the request, or no logo stored: 404. `servePhoto()` still asks `is_public_drive_file` first (a `site_content` logo is on that list), so the existing checks stand.

## Why `/api/photos/` stayed locked
Opening it would make every Drive file the public-file list admits fetchable by a stranger while the website is locked, which is far wider than a logo. This is the narrow, single-purpose surface the tag host set as precedent (`2026-12-10-tag-host-serves-tags.md`).

## Deliverable 5: host, not a number in the path
Resolved from the host. Every caller (`loginLogo()`, `chooseMailLogo()`) already runs scoped to one shelter by host; a shelter number in the path would be a second source of truth that could disagree with the host. **No caller without a host scope was found.** The four `loginLogo()` callers (`AppHeader`, `login/page`, `login/forgot/page`, `login/request/page`) all call the helper, so they follow it.

## Caching
The URL carries `?v=<file id>` (login page and mail). A request whose `v` is the current id is cached a day (`servePhoto`'s immutable header); one without it is cached five minutes, so a replaced logo shows soon.

## Mail
`chooseMailLogo()` no longer asks whether the website is open. It still requires the host to resolve to this shelter, so never another shelter's logo. `resolve()` lost its `open` field.

## Driven on dev (2026-12-10, plain signed-out `curl`, header `x-public-site: locked` and `off`)
`/api/shelter-logo` answered `200 image/png` in both; `/api/photos/<that id>` answered `307` to `/login?next=...` in both. The login page's img now points at `/api/shelter-logo?v=<id>`.

## NOT proved on dev
The production mail opened in Gmail (task 2 of `#mlogo`, his, after a release), and Lanna's real sign-in page, which needs a deploy.
