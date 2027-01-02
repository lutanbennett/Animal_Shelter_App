import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";
import { originKeyRefuses } from "@/lib/origin-key";
import { initialLocaleCookie, localeCookieName, localePathHeader, localePlaceHeader } from "@/lib/i18n/locales";
import { foreignActionOrigin } from "@/lib/auth/action-origin";
import { hostRedirect, platformRedirect, requestHost } from "@/lib/site-hosts";
import { isPublicPage, languagePlace, pathLocale } from "@/lib/public-paths";

/**
 * The scheduled alert run (src/app/api/status/alerts/route.ts) has no
 * session — the Worker's cron calls it with the service-role key as a
 * bearer, which the route checks. Exactly this path, POST only; everything
 * else goes through the session gate as before.
 */
const STATUS_ALERTS_PATH = "/api/status/alerts";
/** Same for the calendar sweep (src/app/api/calendar/sweep/route.ts). */
const CALENDAR_SWEEP_PATH = "/api/calendar/sweep";
/** The merchandise shop's daily supplier email (src/app/api/merch/supplier-emails/route.ts): same bearer guard. */
const MERCH_SUPPLIER_EMAILS_PATH = "/api/merch/supplier-emails";
/** The daily mail to Admins while Drive is disconnected (src/app/api/holding/daily-notice/route.ts): same bearer guard. */
const HOLDING_DAILY_NOTICE_PATH = "/api/holding/daily-notice";
const HEALTH_SNAPSHOT_PATH = "/api/health/snapshot";
/** The timed drain of held files (#emhld t14): which shelters wait, then one drain per shelter; same bearer guard. */
const HOLDING_SWEEP_PATHS = ["/api/holding/waiting", "/api/holding/drain"];
/** The read-only health feed Home Assistant polls (src/app/api/status/health/route.ts): GET only, guarded by its own bearer token. */
/** The daily clean-up of the report-an-animal photo bucket (src/app/api/animal-reports/photo-retention/route.ts): same bearer guard. */
const REPORT_PHOTO_RETENTION_PATH = "/api/animal-reports/photo-retention";
/** The daily staged-upload sweep (src/app/api/uploads/staged-sweep/route.ts): same bearer guard. */
const STAGED_SWEEP_PATH = "/api/uploads/staged-sweep";
/** The dead Drive link check (src/app/api/drive-links/check/route.ts, #dlnkc): same bearer guard. */
const DRIVE_LINKS_PATH = "/api/drive-links/check";
/** The nightly storage recount (src/app/api/storage/recount/route.ts, #stpie): same bearer guard. */
const STORAGE_RECOUNT_PATH = "/api/storage/recount";
/** The monthly full check on the Pi (src/app/api/storage/monthly/route.ts, #stkjb t7): same bearer guard. */
const STORAGE_MONTHLY_PATH = "/api/storage/monthly";
/** An emailed invoice from the Worker (src/app/api/bills/email/route.ts, #vmail): same bearer guard. */
const BILLS_EMAIL_PATH = "/api/bills/email";
/** An emailed medical document from the Worker (src/app/api/medical/email/route.ts, #mdocs): same bearer guard. */
const MEDICAL_EMAIL_PATH = "/api/medical/email";
/** The read-only health feed Home Assistant polls (src/app/api/status/health/route.ts): GET only, guarded by its own bearer token. */
const STATUS_HEALTH_PATH = "/api/status/health";
/** Supabase's Send Email auth hook (src/app/api/auth/send-email/route.ts): POST only, guarded by its own signature check. */
const AUTH_SEND_EMAIL_PATH = "/api/auth/send-email";
/** Which shelter this address serves (src/app/api/shelter-ping/route.ts): GET only, asked by the server itself with no session. */
const SHELTER_PING_PATH = "/api/shelter-ping";

export default async function proxy(request: NextRequest) {
  // Pi only (see src/lib/origin-key.ts): refuse what did not come through the Worker.
  if (originKeyRefuses(request.headers.get("x-origin-key"), {
    ORIGIN_KEY: process.env.ORIGIN_KEY,
    PHOTO_CACHE_DIR: process.env.PHOTO_CACHE_DIR,
  })) {
    return new NextResponse("Forbidden", { status: 403, headers: { "cache-control": "no-store" } });
  }
  // CR-34: a Server Action is answered only for its own address, not for any sibling shelter subdomain.
  if (foreignActionOrigin(request.method, (n) => request.headers.get(n))) {
    return new NextResponse("Forbidden", { status: 403, headers: { "cache-control": "no-store" } });
  }
  // Never trust a client-sent language header: the proxy alone says what the path names.
  request.headers.delete(localePathHeader);
  // /th/<public page> is the Thai twin of <public page> (#t48xh slice A); null for anything else.
  const pathNamed = pathLocale(request.nextUrl.pathname);
  const thRest = pathNamed?.rest ?? null;
  // Which of the shelter's two language lists this page is on (#lngav t3); overwrites anything the client sent.
  request.headers.set(localePlaceHeader, languagePlace(request.nextUrl.pathname));
  // Which address serves what (src/lib/site-hosts.ts): public pages on the public
  // address, the staff app on the app address, each sending the visitor to the other.
  // Navigations only; a Server Action is a POST and is answered where it was sent.
  if (request.method === "GET" || request.method === "HEAD") {
    // The platform front door (cooperjaidee.org) maps to no shelter: it serves the console and sign-in only.
    const reqHost = requestHost((n) => request.headers.get(n));
    const toPlatform = platformRedirect(reqHost, request.nextUrl.pathname);
    // Absolute, on the host the visitor used: request.url is the Pi's own address behind the Worker.
    // A redirect is only a Location header the browser follows, so (unlike a rewrite) it is safe on the Pi's
    // 127.0.0.1 bind: measured by scripts/pi-shaped-check.mjs, docs/decisions/2026-11-23-pi-absolute-url-class.md.
    if (toPlatform) return NextResponse.redirect(`https://${reqHost}${toPlatform}`, 307);
    const to = hostRedirect(
      reqHost,
      thRest ?? request.nextUrl.pathname,
      { isPublicPage },
    );
    if (to) {
      return NextResponse.redirect(`https://${to}${request.nextUrl.pathname}${request.nextUrl.search}`, 307);
    }
  }
  if ((request.nextUrl.pathname === STATUS_ALERTS_PATH || request.nextUrl.pathname === CALENDAR_SWEEP_PATH || request.nextUrl.pathname === MERCH_SUPPLIER_EMAILS_PATH || request.nextUrl.pathname === HOLDING_DAILY_NOTICE_PATH || request.nextUrl.pathname === HEALTH_SNAPSHOT_PATH || HOLDING_SWEEP_PATHS.includes(request.nextUrl.pathname) || request.nextUrl.pathname === REPORT_PHOTO_RETENTION_PATH || request.nextUrl.pathname === STAGED_SWEEP_PATH || request.nextUrl.pathname === DRIVE_LINKS_PATH || request.nextUrl.pathname === STORAGE_RECOUNT_PATH || request.nextUrl.pathname === STORAGE_MONTHLY_PATH || request.nextUrl.pathname === BILLS_EMAIL_PATH || request.nextUrl.pathname === MEDICAL_EMAIL_PATH || request.nextUrl.pathname === AUTH_SEND_EMAIL_PATH) && request.method === "POST") {
    return NextResponse.next();
  }
  if (request.nextUrl.pathname === SHELTER_PING_PATH && request.method === "GET") {
    return NextResponse.next();
  }
  if (request.nextUrl.pathname === STATUS_HEALTH_PATH && request.method === "GET") {
    return NextResponse.next();
  }
  // A first visit from a Thai phone: no `locale` cookie yet, Thai first in
  // Accept-Language. Set the cookie (on the request, so this render sees it,
  // and on the response, so the browser keeps it); the toggle overwrites it
  // afterwards. A response that sets a cookie is never edge-cached
  // (worker/index.mjs), so this cannot leak a Thai page to anyone else.
  // A /th/ path names its language, so it sets no cookie and stays edge-cacheable.
  const start =
    !thRest &&
    request.method === "GET" && !request.nextUrl.pathname.startsWith("/api/")
      ? initialLocaleCookie(request.cookies.get(localeCookieName)?.value, request.headers.get("accept-language"))
      : null;
  if (start) request.cookies.set(localeCookieName, start);
  // The /th/<page> -> /<page> mapping is next.config.ts rewrites(), keyed on this header. It is NOT a
  // NextResponse.rewrite here: that carried an absolute URL built from the visitor's host and scheme, and behind
  // the Worker (Host localhost:3001, https, server bound to 127.0.0.1) Next read it as another origin and
  // proxied it outward over TLS: HTTP 500 on /th (#thpfx). The pathname below only tells the gate which page this is.
  if (thRest) {
    request.headers.set(localePathHeader, pathNamed!.locale);
    request.nextUrl.pathname = thRest;
  }
  const response = await updateSession(request);
  if (start) {
    response.cookies.set(localeCookieName, start, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  }
  return response;
}

/**
 * Only Next's own build output and the favicon skip the gate. Image
 * extensions used to be skipped too, which meant any route whose path
 * ended in .png or .svg bypassed sign-in; the one static file public
 * pages need, /lca-logo.jpg, is on the public list instead.
 */
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
