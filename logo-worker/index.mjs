// The shelter logo's own small Worker (#lgcch t6). It carries none of the app, so it starts in milliseconds where the app's Worker can
// take 1-2 s cold. It answers /api/shelter-logo from the same edge cache the app Worker fills (worker/logo-key.mjs is the one key),
// then from its own permanent copy (store.mjs, #lgcch t8), and on a miss of both hands the request to the app Worker through the APP
// service binding, which resolves the shelter and serves the image. It never decides WHICH shelter's logo: both keys carry the host,
// and a miss goes to the app, which does exactly what it did before. Anything that is not a GET of this one path is also handed to
// the app, unchanged. It also keeps public photos (photos.mjs, #phfst t2).
import { logoCacheKey } from "../worker/logo-key.mjs";
import { withSecurityHeaders } from "../worker/security-headers.mjs";
import { handlePhoto, photoKey } from "./photos.mjs";
import { readStored, storable, storeKey, writeStored } from "./store.mjs";

function answered(response, from) {
  const out = new Response(response.body, response);
  out.headers.set("x-lanna-cache", from);
  out.headers.set("x-lanna-served-by", "logo-worker");
  return out;
}

export async function handle(request, env, ctx) {
  const url = new URL(request.url);
  const photo = photoKey(request, url);
  if (photo) return handlePhoto(request, env, ctx, photo, url);
  if (request.method !== "GET" || url.pathname !== "/api/shelter-logo") return env.APP.fetch(request);

  const cacheKey = logoCacheKey(request, url);
  const hit = await caches.default.match(cacheKey);
  if (hit) return answered(hit, "HIT");

  const key = storeKey(request, url);
  const stored = await readStored(env, key);
  if (stored) {
    ctx.waitUntil(caches.default.put(cacheKey, stored.clone()).catch(() => {}));
    return answered(stored, "STORE");
  }

  const response = await env.APP.fetch(request);
  if (env.LOGOS && key && storable(response)) ctx.waitUntil(writeStored(env, key, response.clone()));
  return response;
}

export default {
  async fetch(request, env, ctx) {
    return withSecurityHeaders(await handle(request, env, ctx));
  },
};
