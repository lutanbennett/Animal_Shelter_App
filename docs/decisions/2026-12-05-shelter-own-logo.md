# 2026-12-05 — Every shelter wears its own logo, else the product mark (#lcalg)

**Rule:** a page that speaks for a shelter draws `site_content.logo_drive_file_id` (0429, set on `/admin/website`, the pattern
`PublicHeader.tsx` already used). A shelter with none shows the **product mark** (`/cooper-jaidee-icon.svg`), never another
shelter's. Why the product mark and not Lanna's or blank: Lanna's file is one customer's identity; blank leaves a hole; the product
mark is what a shelter that has uploaded nothing honestly is. No migration, no change to `/admin/website`.

## The two named call sites
- `src/app/page.tsx` hero: was `/lca-logo-transparent.png` unconditionally; now the shelter's logo (no width, so a transparent PNG is
  not flattened, #m52yp) else the product mark.
- `loginLogo()` (`src/lib/login-identity.ts`): product host unchanged; a shelter now reads its own logo, else the product mark.

## Family sweep (`grep -rn "lca-logo" src/`)
| Place | Verdict |
|---|---|
| `AppHeader.tsx` (staff header badge, was `/lca-logo-160.jpg`) | **Shelter talking — fixed**; uses `loginLogo()`. |
| `memes/make/MemeMaker.tsx` (watermark, was `/lca-logo.jpg`) | **Shelter talking — fixed**; `logoSrc` prop from `loginLogo()`, same-origin so the canvas stays clean. |
| `lib/site/share.ts` `LOGO_PATH` (share-picture fallback) | **Shelter talking — NOT fixed**: it is share/search metadata, owned by `#hrotx`. Left on purpose; stays on `#lcalg`. |
| `components/OfflineBanner.tsx` (`PROBE_URL`) | Product/neutral: a reachability probe, never shown. Left. |
| `lib/donations/assets/seal.ts` | A comment only; no file reference. Left. |
| `public-paths.ts`, `site-hosts.ts`, tests | Allow-lists keeping the static files fetchable. Left. |

## Second-shelter proof (`test-shelter-2`, `DEV_SHELTER_ID` set, server on :3003)
Read-only: with no logo set, `/` and `/login` both render `src="/cooper-jaidee-icon.svg"` (before: Lanna's). **Logo-SET case NOT
proven in a browser**: a direct service-role write to the shared dev row was refused by the permission classifier and I did not work
round it; the upload through `/admin/website` was not driven. Code path is the same one `PublicHeader.tsx` uses. A dev `next dev`
on :3003 was left running (a `pkill` was refused).

Found, not fixed: none beyond the above. Words (`#hrotx`) and colours (`#thmcl`) untouched.
