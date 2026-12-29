import { defaultLocale, isLocale, locales, type LanguagePlace, type Locale } from "./i18n/locales.ts";
/**
 * The public tier of the site — reachable signed out, and rendered
 * without the app's header and sidebar signed in (a signed-in staff
 * member sees the same page a visitor does, plus an "Open the app"
 * button in the public header). Shared by the proxy (auth gate) and
 * the layout's PublicPathGate, so the two can't drift.
 *
 * /api/photos/ is the image proxy (src/app/api/photos/[fileId]/route.ts)
 * — it must not be auth-gated, since (a) that's no more open than the
 * direct Drive "anyone with the link" URLs it replaces and (b) the public
 * pages render photos for signed-out visitors and would otherwise
 * 307-redirect every <img> request to /login. /adopt reads
 * public_resident_profiles (Section 6 "Public/Anonymous" RBAC tier),
 * /our-work the public_projects views (0042), /foster, /volunteer,
 * /donate site_pages / site_content (0059, 0099), /friends public_shelter_friends
 * (0076), and /privacy is static text
 * (the notice Google's consent screen links to). /r/ is the address on a
 * resident's RFID card: a visitor sees the resident's public card there
 * (public_resident_cards, 0068) and a signed-in user is sent on to the
 * hub (src/app/r/[code]/page.tsx). /e/ is the address on an enclosure's
 * QR code and works the same way: a visitor sees the enclosure and who
 * lives there (public_enclosures, 0079), a signed-in user is sent on to
 * the enclosure page (src/app/e/[id]/page.tsx). /robots.txt is
 * src/app/robots.ts, which a crawler fetches signed out, and /sitemap.xml
 * (src/app/sitemap.ts) is what it names — an empty list while the site is
 * locked, so it is reachable in both states like robots.txt. /lca-logo.jpg is the
 * one static file the proxy still sees (its matcher no longer skips image
 * extensions) — the logo on the login page and the public header.
 * /api/version (src/app/api/version/route.ts) is the build's version and
 * commit, nothing else; deploy and migration tooling ask it signed out, on
 * locked environments too. Exact path only. It is not an isPublicPage()
 * page, so the Worker never edge-caches it.
 */

export const PUBLIC_PATHS = ["/", "/login", "/login/forgot", "/login/request", "/auth/callback", "/auth/confirm", "/auth/handoff", "/robots.txt", "/sitemap.xml", "/lca-logo.jpg", "/lca-logo-160.jpg", "/lca-logo.png", "/lca-logo-transparent.png", "/cooper-jaidee-icon.svg", "/icon-192.png", "/api/version", "/api/shelter-logo", "/demo", "/platform/enquire", "/platform/about", "/platform/cooper", "/platform/spending", "/platform/faq"];

/**
 * The public *pages* — the one list. The proxy (isPublicPath), the layout gate
 * (isPublicPage) and the Worker (worker/index.mjs, which decides what the edge
 * caches) all derive from it; do not write these prefixes out anywhere else.
 */
export const PUBLIC_PAGE_PREFIXES = ["/adopt", "/campaigns", "/services", "/our-work", "/foster", "/volunteer", "/donate", "/about", "/friends", "/shop", "/privacy", "/events", "/r", "/e"];

/** Pages that exist only per item (/r/CODE, /e/ID): the bare "/r" and "/e" are not public paths. */
const PER_ITEM_PAGE_PREFIXES = ["/r", "/e"];

/**
 * Public pages the Worker must NOT keep in the edge cache. /r/ and /e/ are
 * per-resident and per-enclosure pages read live from public_resident_cards
 * and public_enclosures: a copy kept for ten minutes could show a resident or
 * enclosure that has since been withdrawn, and a card scan wants the current
 * state. They are also low traffic, so caching buys almost nothing. Decided
 * 2026-10-12 (docs/decisions/2026-10-12-r-and-e-not-edge-cached.md); this is
 * what the Worker's old, separate list already did. /services (desexing drives: places left, and a sign-up) is the fourth, and /campaigns the third: it asks for money for
 * a named animal and shows how much has been given, and a figure kept for ten minutes after
 * an appeal closed or reached its goal would keep asking (docs/decisions/2026-10-16-appeals-public-pages.md).
 */
export const NOT_EDGE_CACHED_PAGE_PREFIXES = ["/r", "/e", "/campaigns", "/services", "/shop/merch/checkout", "/shop/merch/order"];

/** What the Worker may edge-cache: every public page except the above. */
export const EDGE_CACHED_PAGE_PREFIXES = PUBLIC_PAGE_PREFIXES.filter((p) => !NOT_EDGE_CACHED_PAGE_PREFIXES.includes(p));

// /api/videos/ is here for a video on a publicly shared adoption update (0303): the route itself answers a
// signed-out visitor only for a file is_public_drive_file lists, and 404s every other id.
export const PUBLIC_PATH_PREFIXES = [
  "/api/photos/",
  "/api/videos/",
  "/platform/photo/", // the product site's own pictures (#hrosb): answers only a file in public_platform_content
  "/platform/export/", // a shelter's single-use download link (0495): the token in the path is the only key, checked by the database
  "/platform/features/", // the product site's feature pages (#psubp); /platform/about is an exact entry above
  ...PUBLIC_PAGE_PREFIXES.map((p) => (PER_ITEM_PAGE_PREFIXES.includes(p) ? `${p}/` : p)),
];

/**
 * What stays reachable signed out while the public site is locked
 * (src/lib/public-site.ts): sign-in and its callback, the landing page at
 * "/" (the home page renders it for a signed-out visitor), robots.txt, and
 * /privacy — Google's OAuth consent screen links to it, and lists the
 * homepage too, which is why "/" is a real page rather than a redirect.
 * No /api/photos/: the landing page shows only the static logo, and every
 * page that renders Drive photos is behind sign-in, so its <img> requests
 * carry the session cookie. No /r/ or /e/ either: a scanned card or QR
 * code lands on /login with ?next= and goes back there after sign-in.
 */
export const LOCKED_PUBLIC_PATHS = ["/", "/login", "/login/forgot", "/login/request", "/auth/callback", "/auth/confirm", "/auth/handoff", "/robots.txt", "/sitemap.xml", "/lca-logo.jpg", "/lca-logo-160.jpg", "/lca-logo.png", "/lca-logo-transparent.png", "/cooper-jaidee-icon.svg", "/icon-192.png", "/api/version", "/api/shelter-logo", "/demo", "/platform/enquire", "/platform/about", "/platform/cooper", "/platform/spending", "/platform/faq"];

export const LOCKED_PUBLIC_PATH_PREFIXES = ["/privacy", "/platform/export/", "/platform/features/", "/platform/photo/"];

/**
 * Whether `pathname` is under `prefix` at a segment boundary: "/adopt" and
 * "/adopt/12" are, "/adoptive" is not. A prefix ending in "/" already
 * names a segment boundary and is matched as written.
 */
function underPrefix(pathname: string, prefix: string): boolean {
  if (prefix.endsWith("/")) return pathname.startsWith(prefix);
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function isPublicPath(pathname: string, locked = false): boolean {
  const paths = locked ? LOCKED_PUBLIC_PATHS : PUBLIC_PATHS;
  const prefixes = locked ? LOCKED_PUBLIC_PATH_PREFIXES : PUBLIC_PATH_PREFIXES;
  return paths.includes(pathname) || prefixes.some((prefix) => underPrefix(pathname, prefix));
}

/** The public *pages* (not /login or the photo proxy): no app chrome. */
export function isPublicPage(pathname: string): boolean {
  return pathname === "/" || PUBLIC_PAGE_PREFIXES.some((prefix) => underPrefix(pathname, prefix));
}

/**
 * While the website is off (PUBLIC_SITE "off", src/lib/public-site.ts): the
 * website pages a signed-in login is turned away from, to the app. Not "/"
 * (src/app/page.tsx sends a signed-in login on itself), not /privacy
 * (Google's consent screen links to it, so it answers in every state), and not
 * /r/ or /e/ (the address on a resident's card and an enclosure's QR code:
 * their pages already forward a signed-in login into the app).
 */
export function isWebsitePageWhenOff(pathname: string): boolean {
  if (pathname === "/") return false;
  if (["/privacy", ...PER_ITEM_PAGE_PREFIXES].some((prefix) => underPrefix(pathname, prefix))) return false;
  return isPublicPage(pathname);
}

/** Whether the Worker may edge-cache this public page. */
export function isEdgeCachedPage(pathname: string): boolean {
  // A not-cached prefix may sit UNDER a cached one (/shop/merch/checkout under /shop), which the exact-match filter above cannot
  // express, so it is asked of the path itself.
  if (NOT_EDGE_CACHED_PAGE_PREFIXES.some((prefix) => underPrefix(pathname, prefix))) return false;
  return pathname === "/" || EDGE_CACHED_PAGE_PREFIXES.some((prefix) => underPrefix(pathname, prefix));
}

/**
 * Slice A of #t48xh: the explicit Thai address. `/th/adopt` is the Thai twin of
 * `/adopt`; English keeps its bare addresses. Returns the bare path the request
 * is rewritten to, or null when `pathname` is not a `/th/` address for a public
 * PAGE. Scoped here on purpose: a staff path (`/th/bills`), a look-alike
 * (`/thailand`, `/th2`) and a non-page public path (`/th/login`, `/th/api/...`)
 * are all null, so the proxy leaves them exactly as they are.
 */
export function pathLocale(pathname: string): { locale: Locale; rest: string } | null {
  // Every language but the default names itself in the address: /th/..., and any later entry in locales.
  const locale = locales.find((l) => l !== defaultLocale && (pathname === `/${l}` || pathname.startsWith(`/${l}/`)));
  if (!locale) return null;
  const rest = pathname.slice(locale.length + 1) || "/";
  // The product page's Thai twin (#cjseo): not a shelter public page, but it has a Thai address for search engines.
  if (rest === "/platform/about" || rest === "/platform/cooper" || rest === "/platform/spending" || rest === "/platform/faq" || rest.startsWith("/platform/features/")) return { locale, rest };
  return isPublicPage(rest) ? { locale, rest } : null;
}

/** The bare path a language-prefixed public address is rewritten to (any listed language), or null. */
export function localePathRest(pathname: string): string | null {
  return pathLocale(pathname)?.rest ?? null;
}

/** Kept for its callers and tests: the Thai prefix only. New code asks pathLocale / localePathRest. */
export function thPathRest(pathname: string): string | null {
  const p = pathLocale(pathname);
  return p?.locale === "th" ? p.rest : null;
}

/**
 * Slice B of #t48xh: the one place a link learns the Thai address. `localizedHref("/adopt", "th")`
 * is `/th/adopt`; English, a staff path, an external or hash-only href, and an href already under
 * `/th` come back unchanged. Query and hash are kept. Slices C and D build `/th/` URLs with this.
 */
export function localizedHref(href: string, locale: string): string {
  if (locale === defaultLocale || !isLocale(locale) || !href.startsWith("/") || href.startsWith("//")) return href;
  const cut = href.search(/[?#]/);
  const path = cut === -1 ? href : href.slice(0, cut);
  const tail = cut === -1 ? "" : href.slice(cut);
  if (!isPublicPage(path)) return href;
  return (path === "/" ? `/${locale}` : `/${locale}${path}`) + tail;
}

/** The same page in the other language: the address the toggle goes to, or null for a non-public page. */
export function otherLanguageHref(pathname: string, next: string): string | null {
  const bare = localePathRest(pathname) ?? pathname;
  if (!isPublicPage(bare)) return null;
  return localizedHref(bare, next);
}

/** Which language list a path belongs to: the public website (and the anonymous adopter update) or the app, login included. */
export function languagePlace(pathname: string): LanguagePlace {
  const bare = localePathRest(pathname) ?? pathname;
  return isPublicPage(bare) || bare === "/adopter-update" ? "website" : "app";
}

/**
 * #thchr: true where the staff app's header and sidebar must not be drawn. A `/th` address keeps
 * its prefix in the browser (the Thai twin is a rewrite), so it is tested by its bare twin via
 * thPathRest. A `/th` address thPathRest does not know (null) is still a Thai public-site address,
 * never a staff page, so it is chromeless too: a shelter's menu must not appear on the product site.
 */
export function isChromelessPath(pathname: string): boolean {
  if (locales.some((l) => l !== defaultLocale && (pathname === `/${l}` || pathname.startsWith(`/${l}/`)))) return true;
  return isPublicPage(pathname) || pathname === "/adopter-update" || pathname === "/access-requested" || pathname === "/demo" || pathname === "/platform" || pathname === "/admin/security/verify" || pathname.startsWith("/platform/");
}
