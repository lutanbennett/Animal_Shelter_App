// The shelter logo's own small Worker (#lgcch t6). It carries none of the app, so it starts in milliseconds where the app's Worker can
// take 1-2 s cold. It answers /api/shelter-logo from the same edge cache the app Worker fills (worker/logo-key.mjs is the one key),
// and on a miss hands the request to the app Worker through the APP service binding, which resolves the shelter, serves the image and
// stores it. It never decides WHICH shelter's logo: the key carries the host, and a miss goes to the app, which does exactly what it
// did before. Anything that is not a GET of this one path is also handed to the app, unchanged.
import { logoCacheKey } from "../worker/logo-key.mjs";
import { withSecurityHeaders } from "../worker/security-headers.mjs";

export async function handle(request, env) {
  const url = new URL(request.url);
  const mine = request.method === "GET" && url.pathname === "/api/shelter-logo";
  if (mine) {
    const hit = await caches.default.match(logoCacheKey(request, url));
    if (hit) {
      const out = new Response(hit.body, hit);
      out.headers.set("x-lanna-cache", "HIT");
      out.headers.set("x-lanna-served-by", "logo-worker");
      return out;
    }
  }
  return env.APP.fetch(request);
}

export default {
  async fetch(request, env) {
    return withSecurityHeaders(await handle(request, env));
  },
};
