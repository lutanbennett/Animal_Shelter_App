// What the small program (logo-worker/) asks before it serves or saves a public photo (#phfst t2): is this host's shelter website
// open, and is the product site open? Only a plain yes opens either. A shelter whose lookup gave no shelter or no website state
// (unknown host, failed lookup) is NOT open here, unlike the page cache: a photo saved for a locked shelter would stay a day.
import { publicSiteStateFor, isPlatformSiteLocked } from "../src/lib/public-site.ts";

export const SITE_LOCK_PATH = "/api/site-lock";

/** `request` must already have been through withShelter(), which drops any x-shelter-id / x-public-site a visitor sent. */
export function siteLockAnswer(request, env) {
  const own = request.headers.get("x-public-site");
  const shelter = !!request.headers.get("x-shelter-id") && !!own && publicSiteStateFor(own, env?.PUBLIC_SITE) === "open";
  const platform = !isPlatformSiteLocked(env?.PLATFORM_SITE, !!env?.PLATFORM_HOST);
  return new Response(JSON.stringify({ shelter, platform }), {
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}
