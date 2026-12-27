import { createServerClient } from "@supabase/ssr";
import { authCookieOptions } from "./cookie-options";
import { SHELTER_HEADER, requestShelterHeaders } from "./shelter-header";
import { NextResponse, type NextRequest } from "next/server";
import {
  PASSWORD_CHANGE_PATH,
  mustChangePassword,
  signedInWithPassword,
} from "@/lib/auth/password-change";
import { loadSessionRole, signedInLandingPath } from "@/lib/auth/app-access";
import { ACCESS_REQUESTED_PATH, DEFAULT_SIGNED_IN_PATH, NO_ACCESS_PATH, safeNextPath } from "@/lib/auth/next-path";
import { CHOOSER_PATH } from "@/lib/auth/chooser-path";
import { frontDoorKeeps } from "@/lib/auth/front-door-paths";
import { isPublicPage, isPublicPath as isPublicPathname, isWebsitePageWhenOff, localePathRest } from "@/lib/public-paths";
import { ADOPTER_PATH, loadAdopterScope } from "@/lib/adopter/scope";
import { PUBLIC_SITE_HEADER, isPlatformSiteLocked, isPublicSiteLocked, isPublicSiteOff, isSearchClosed, publicSiteStateFor } from "@/lib/public-site";
import { PRODUCT_HOME, isLockableProductPath } from "@/lib/platform-features";
import { isPlatformHostname, requestHost } from "@/lib/site-hosts";

/**
 * Refreshes the Supabase auth cookie on every request (required so server
 * components always see a valid session) and redirects signed-out users
 * away from everything except the public paths/prefixes above.
 */
export async function updateSession(request: NextRequest) {
  const pass = () => NextResponse.next({ request });
  let response = pass();

  // Read before getUser(): a refresh the server refuses makes the client
  // clear these cookies, and this is what tells "signed in, now expired"
  // from "never signed in".
  const hadSession = request.cookies.getAll().some((c) => /^sb-.+-auth-token(\.\d+)?$/.test(c.name));

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions: authCookieOptions,
      global: { headers: requestShelterHeaders(request.headers.get(SHELTER_HEADER)) },
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          response = pass();
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const site = publicSiteStateFor(request.headers.get(PUBLIC_SITE_HEADER));
  const locked = isPublicSiteLocked(site);
  // "off" is locked and more: no website for a signed-in login either
  // (src/lib/public-site.ts, #br3f3).
  const off = isPublicSiteOff(site);
  // What search engines are told. On the platform host that is the product site's own switch, not the shelter's lock (#cjseo).
  const searchClosed = isSearchClosed(isPlatformHostname(requestHost((n) => request.headers.get(n)) ?? ""), locked);
  const isPublicPath = isPublicPathname(request.nextUrl.pathname, locked);

  // The product site's own lock (#cjlck, PLATFORM_SITE): its pages are for a product administrator only. The database says
  // who that is (is_product_admin(), the list of people behind the console), and anything but a plain yes is a no. The
  // product home stays an address that answers: it draws the "not open yet" page itself (src/app/platform/about/page.tsx),
  // as "/" does for a locked shelter. Everything else asks a stranger to sign in, and sends a login that is not on the
  // list to that same page, never to /login, which would send it straight back.
  const bare = localePathRest(request.nextUrl.pathname) ?? request.nextUrl.pathname;
  if (isPlatformSiteLocked() && isLockableProductPath(bare) && bare !== PRODUCT_HOME) {
    const { data: productAdmin } = user ? await supabase.rpc("is_product_admin") : { data: false };
    if (productAdmin !== true) {
      const url = request.nextUrl.clone();
      url.search = "";
      if (user) {
        url.pathname = PRODUCT_HOME;
      } else {
        url.pathname = "/login";
        url.searchParams.set("next", `${request.nextUrl.pathname}${request.nextUrl.search}`);
      }
      return noindex(withCookies(NextResponse.redirect(url), response), true);
    }
  }

  // Signed out: to /login, remembering where they were going so the
  // sign-in lands them back there, not on the residents list.
  // src/lib/auth/next-path.ts. (Enclosure QR codes, /e/…, and resident
  // cards, /r/…, are public pages and only come through here while the
  // public site is locked — then the scan resumes after sign-in.)
  //
  // #lkany: "locked" means STRANGERS OUT, STAFF MAY PREVIEW (src/lib/public-site.ts) — and preview is app access, not
  // merely a session. Until 2026-12-17 this gate asked only `!user`, so every signed-in account walked onto the
  // unlaunched website, an adopter login included; that contradicts the one non-Admin exception in CLAUDE.md, which
  // says that account "can reach nothing else at all". A signed-in login whose cards do not enter the app is therefore
  // turned away from a WEBSITE PAGE exactly as a stranger is, with the same ?next=, so a scanned resident card or
  // enclosure QR still resumes after a staff sign-in. Only website pages: the app's own paths are decided further down,
  // where an adopter still reaches /adopter-update and a role-less login /access-requested. What a card means here is
  // "any card that enters the app", decided in docs/decisions/2026-12-17-signin-landing.md; no role is ever named, and
  // the question is asked only when it can change the answer, so an open site pays nothing for it.
  const previewRefused =
    !!user && locked && !isPublicPath && isPublicPage(request.nextUrl.pathname)
      ? !(await loadSessionRole(supabase))?.entersApp
      : false;
  if ((!user || previewRefused) && !isPublicPath) {
    const url = request.nextUrl.clone();
    const next = `${request.nextUrl.pathname}${request.nextUrl.search}`;
    url.pathname = "/login";
    url.search = "";
    url.searchParams.set("next", next);
    // A session that was there and no longer is (the 60-day inactivity
    // timeout, a revoked refresh token) is told so, and the redirect carries
    // the cleared cookies so /login does not retry the dead token.
    // Not for a login that is signed in and merely not a previewer (#lkany): its session is alive, so "expired" would
    // be a lie, and /login sends it on to whatever its own account can reach.
    if (hadSession && !user) url.searchParams.set("error", "expired");
    return noindex(withCookies(NextResponse.redirect(url), response), searchClosed);
  }

  // "/" is the public home page for everyone — a signed-in staff member
  // sees it as a visitor does, with "Open the app" in its header.
  if (user && request.nextUrl.pathname === "/login") {
    const role = await loadSessionRole(supabase);
    // An adopter (verified email = a live contact, no staff card) lands on the page for sending news (#l5gxn).
    if (!role?.entersApp && (await loadAdopterScope(supabase))) {
      return noindex(NextResponse.redirect(new URL(ADOPTER_PATH, request.nextUrl.origin)), searchClosed);
    }
    // A session that opens nothing (archived since it signed in, or never given a role) is shown what is true and kept
    // signed in (#rqoth.t5); Sign out on that page is its way back to a fresh sign-in. With no shelter on the request
    // there is nobody to have asked, so the session is ended here as before and /login says the site is not set up.
    if (!role) {
      if (SHELTER_HEADER in requestShelterHeaders(request.headers.get(SHELTER_HEADER))) {
        return noindex(NextResponse.redirect(new URL(ACCESS_REQUESTED_PATH, request.nextUrl.origin)), searchClosed);
      }
      await supabase.auth.signOut();
      return noindex(response, searchClosed);
    }
    const next = safeNextPath(request.nextUrl.searchParams.get("next"));
    return noindex(
      NextResponse.redirect(new URL(signedInLandingPath(role, next, site), request.nextUrl.origin)),
      searchClosed,
    );
  }

  // Website off: "/" is no page for a signed-in login. Sent where a fresh
  // sign-in lands — the app, or /no-access when its cards open nothing —
  // as a plain redirect here, because the page's own redirect
  // (src/app/page.tsx, kept as a backstop) arrives only after the root
  // loading screen has started streaming.
  if (user && off && request.nextUrl.pathname === "/") {
    const role = await loadSessionRole(supabase);
    const url = request.nextUrl.clone();
    url.pathname = signedInLandingPath(role, null, site);
    url.search = "";
    return noindex(withCookies(NextResponse.redirect(url), response), searchClosed);
  }

  // An account on a temporary password (src/lib/auth/password-change.ts)
  // goes nowhere but the change-password page until it has its own — when
  // it signed in with that password. A Google sign-in used no password and
  // carries on. Public paths and the photo proxy are left alone so the
  // page itself, and images on it, still load. (The open-site list, locked
  // or not: the lock is about strangers, not about this.)
  if (
    user &&
    !isPublicPathname(request.nextUrl.pathname) &&
    request.nextUrl.pathname !== PASSWORD_CHANGE_PATH &&
    mustChangePassword(user)
  ) {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (signedInWithPassword(session?.access_token)) {
      const url = request.nextUrl.clone();
      url.pathname = PASSWORD_CHANGE_PATH;
      url.search = "";
      return noindex(NextResponse.redirect(url), searchClosed);
    }
  }

  // The app itself is for staff roles only (src/lib/auth/app-access.ts).
  // A public viewer is sent to the home page — it is signed in, so the
  // public site is open to it even while locked. A session with no role at
  // all (archived after it signed in; sign-in refuses one without) is
  // signed out and told why. The change-password page stays reachable to
  // anyone on a temporary password. One role lookup per app request; the
  // public pages, where visitors and public viewers are, skip it.
  //
  // While the website is off a signed-in login gets the locked list too, so
  // a website page comes through here: an app user is sent to the app's
  // home, and a login whose cards open nothing goes to /no-access — never
  // to "/", and /no-access is let through for it, so nothing can loop. An
  // edge redirect from "/" to /home looped exactly that login (#br3f3).
  if (
    user &&
    !isPublicPathname(request.nextUrl.pathname, off) &&
    request.nextUrl.pathname !== PASSWORD_CHANGE_PATH &&
    // The shelter chooser (#apxld): any signed-in login may reach it, with or without a role at THIS host (it lists the
    // shelters the login holds roles at). The page asks my_shelters() and answers not-found when there are none.
    request.nextUrl.pathname !== CHOOSER_PATH &&
    // The page a login with no role here is sent to (#rqoth.t5): it must be reachable BY that login, or the redirect
    // to it loops. The page itself sends anything that does hold a role on to the app or the website.
    request.nextUrl.pathname !== ACCESS_REQUESTED_PATH
  ) {
    const role = await loadSessionRole(supabase);
    // The platform front door (#fdsgn): no shelter here by design. A role-less login may use the console's pages, which ask
    // is_product_admin()/my_shelters() themselves (and the database refuses the rest); it is not signed out as "no site".
    if (!role && isPlatformHostname(requestHost((n) => request.headers.get(n)) ?? "") && frontDoorKeeps(request.nextUrl.pathname)) {
      return noindex(response, searchClosed);
    }
    if (off && role?.entersApp && isWebsitePageWhenOff(request.nextUrl.pathname)) {
      const url = request.nextUrl.clone();
      url.pathname = DEFAULT_SIGNED_IN_PATH;
      url.search = "";
      return noindex(withCookies(NextResponse.redirect(url), response), searchClosed);
    }
    if (off && role && !role.entersApp && request.nextUrl.pathname === NO_ACCESS_PATH) {
      return noindex(response, searchClosed);
    }
    // The one page a login with no staff card may use besides the public site: the adopter's own (#l5gxn). It is let
    // through only for a verified email that is a live contact, and the page and its action ask again.
    if (
      !role?.entersApp &&
      (request.nextUrl.pathname === ADOPTER_PATH || request.nextUrl.pathname.startsWith(ADOPTER_PATH + "/")) &&
      (await loadAdopterScope(supabase))
    ) {
      return noindex(response, searchClosed);
    }
    // Any other route (a staff page typed or bookmarked): an adopter is sent to their own page, kept signed in, and is
    // never signed out as "no role" (the portal spec, docs/decisions/2026-11-13-adopter-portal-schema.md, item 1).
    if (!role?.entersApp && (await loadAdopterScope(supabase))) {
      return noindex(withCookies(NextResponse.redirect(new URL(ADOPTER_PATH, request.nextUrl.origin)), response), searchClosed);
    }
    if (!role?.entersApp) {
      const url = request.nextUrl.clone();
      url.search = "";
      if (role) {
        url.pathname = off ? NO_ACCESS_PATH : "/";
      } else if (SHELTER_HEADER in requestShelterHeaders(request.headers.get(SHELTER_HEADER))) {
        // No role at this shelter: the page that says so, still signed in (#rqoth.t5), not a sign-out and a refusal.
        url.pathname = ACCESS_REQUESTED_PATH;
      } else {
        await supabase.auth.signOut();
        url.pathname = "/login";
        // No shelter on the request: the host is not registered, so say so rather than blame the account (#hostx).
        url.searchParams.set("error", "no_site");
      }
      return noindex(withCookies(NextResponse.redirect(url), response), searchClosed);
    }
  }

  return noindex(response, searchClosed);
}

/**
 * A redirect built after the Supabase client has set cookies (a refreshed
 * token, or the cleared ones from signOut) must carry them, or the browser
 * keeps the old session.
 */
function withCookies(redirect: NextResponse, from: NextResponse): NextResponse {
  for (const cookie of from.cookies.getAll()) redirect.cookies.set(cookie);
  return redirect;
}

/**
 * While the public site is locked nothing on this host is for search
 * engines — pages, redirects, the landing page. Set here rather than per
 * page so nothing can be missed; robots.txt (src/app/robots.ts) says the
 * same to crawlers that read it first.
 */
function noindex(response: NextResponse, closed: boolean): NextResponse {
  if (closed) response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}
