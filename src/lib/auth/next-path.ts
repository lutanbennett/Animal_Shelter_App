/**
 * The `next` parameter that carries "where were you going" through the
 * sign-in flow: the request proxy sets it when it bounces a signed-out
 * visitor to /login, the login form and the Google OAuth leg pass it
 * along, and /auth/callback or the password action redirect to it.
 *
 * Only a same-origin path is honoured, so a crafted link can't send someone
 * off-site right after a genuine sign-in. Rather than listing bad prefixes
 * (`//` was caught; `/\`, which browsers read as `//`, was not), the value
 * is parsed the way a browser would and kept only if it stays on our
 * origin; what comes back is the parsed `pathname + search`, never the raw
 * input, so a fragment or rebuilt absolute URL can't survive. Backslashes
 * and control characters have no legitimate use in a path here and are
 * refused outright (URL parsers silently drop tab and newline, so
 * `/<tab>/evil.com` would otherwise become `//evil.com`).
 */
export function safeNextPath(next: string | null | undefined): string | null {
  if (!next || !next.startsWith("/") || /[\\\u0000-\u001f\u007f]/.test(next)) return null;
  try {
    const url = new URL(next, "http://x");
    // Dot-segments are resolved, so "/a/..//evil.com" parses to the pathname
    // "//evil.com", which a browser reads as another site: refuse that too.
    if (url.origin !== "http://x" || url.pathname.startsWith("//")) return null;
    return url.pathname + url.search;
  } catch {
    return null;
  }
}

/**
 * The app side's home page: where a fresh sign-in lands when nothing asked
 * for somewhere else, and where "Open the app" on the public site goes. "/" is
 * the public home for everyone; "/home" is the home of the app and works out
 * which home the signed-in person gets (My tasks was the landing from
 * 2026-09-26, Lutan; it is now a tile on the home, and `/my` still opens it).
 */
export const DEFAULT_SIGNED_IN_PATH = "/home";

/**
 * The app page that says "you do not have access to this" — where a
 * signed-in app user lands when a page's role check refuses them. Inside
 * the app, with its menu, so they are never thrown out to the public
 * website mid-task (backlog, "A refused page and a booked vet visit both
 * dump you onto the public website"). While the website is off
 * (src/lib/public-site.ts) it is also where a login whose cards open nothing
 * lands, since "/" is no longer somewhere to send it.
 */
export const NO_ACCESS_PATH = "/no-access";

/**
 * Where a signed-in login with NO role at this shelter lands (#rqoth.t5). Until 2026-12-17 every landing path signed
 * that login straight out again with `/login?error=no_role`, so the person saw a refusal and never learned that their
 * sign-in is itself the access request an administrator sees on Settings → Security. They stay signed in here, and the
 * page says which of the two things is true: they are on this shelter's waiting list, or they hold a role at another
 * shelter and cannot yet ask for one here. Not a public path, and let through for a role-less login in the proxy the
 * way the shelter chooser is, so nothing loops.
 */
export const ACCESS_REQUESTED_PATH = "/access-requested";
