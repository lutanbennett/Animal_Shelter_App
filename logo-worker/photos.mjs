// Public photos, kept near the visitor (#phfst t2, docs/decisions/2026-12-28-public-photo-cache.md). Per-region Cache API only, never
// the KV store the logo has: a photo can be taken off the website, so no copy may outlive its day.
//
// Two rules. (1) Only an answer the app marked public is saved, so a private photo never is. (2) While the site is locked nothing is
// read or written: an Admin previewing a locked site gets photos marked public, which must not be handed to a stranger. The app
// Worker says whether the site is open (worker/site-lock.mjs); anything but a plain yes counts as locked.
import { SITE_LOCK_PATH } from "../worker/site-lock.mjs";

const PHOTO_PATH = /^\/(api\/photos|platform\/photo)\/([A-Za-z0-9_-]{10,100})$/; // the id as serve-photo.ts has it
const WIDTH = /^\d{1,4}$/;
export const LOCK_TTL_MS = 30_000;
const lockSeen = new Map(); // host -> { answer, until }

export function clearLockMemory() {
  lockSeen.clear();
}

async function siteLock(url, env, now) {
  const hit = lockSeen.get(url.host);
  if (hit && hit.until > now) return hit.answer;
  try {
    const res = await env.APP.fetch(new Request(new URL(SITE_LOCK_PATH, url.origin)));
    if (res.status !== 200) return null;
    const answer = await res.json();
    lockSeen.set(url.host, { answer, until: now + LOCK_TTL_MS });
    return answer;
  } catch (err) {
    console.error(`photo-cache lock question: ${err?.message ?? err}`);
    return null;
  }
}

/** The cache key: host, route, file, size and format. Nothing else in the address is part of it. */
export function photoKey(request, url) {
  const match = PHOTO_PATH.exec(url.pathname);
  if (request.method !== "GET" || !match) return null;
  const w = url.searchParams.get("w");
  if (w !== null && !WIDTH.test(w)) return null;
  const webp = w !== null && (request.headers.get("accept") ?? "").toLowerCase().includes("image/webp");
  const kind = match[1] === "api/photos" ? "shelter" : "platform";
  return { kind, request: new Request(`${url.origin}/__photo-cache/v1/${kind}/${match[2]}?w=${w ?? "orig"}&fmt=${webp ? "webp" : "std"}`) };
}

export function storablePhoto(response) {
  const cc = response.headers.get("cache-control") ?? "";
  return (
    response.status === 200 &&
    !response.headers.has("set-cookie") &&
    /(?:^|[\s,])public(?:$|[\s,])/.test(cc) &&
    !/private|no-store/.test(cc) &&
    (response.headers.get("content-type") ?? "").startsWith("image/")
  );
}

function marked(response, from) {
  const out = new Response(response.body, response);
  out.headers.set("x-lanna-cache", from);
  out.headers.set("x-lanna-served-by", "logo-worker");
  return out;
}

export async function handlePhoto(request, env, ctx, key, url, now = Date.now()) {
  const lock = await siteLock(url, env, now);
  if (lock?.[key.kind] !== true) return marked(await env.APP.fetch(request), "BYPASS");

  const hit = await caches.default.match(key.request);
  if (hit) return marked(hit, "HIT");

  const response = await env.APP.fetch(request);
  if (!storablePhoto(response)) return marked(response, "BYPASS");
  ctx.waitUntil(caches.default.put(key.request, response.clone()).catch(() => {}));
  return marked(response, "MISS");
}
