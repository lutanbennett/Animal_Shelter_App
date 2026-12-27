// The permanent copy of each shelter's logo (#lgcch t8, docs/decisions/2026-12-27-logo-store.md), in Workers KV, which every region
// reads. Cloudflare's own saved copies are per region and last about a day.
//
// The key is host + logo version (?v=<file id>) + size + format, so a replaced logo (a new ?v=) is a new key and no host can read
// another's entry. Nothing else in the query is part of the key, so made-up parameters cannot use up the daily write allowance.
// Every failure here is swallowed: the store is only ever a shortcut, and the app can still answer.

const FILE_ID = /^[A-Za-z0-9_-]{10,100}$/; // serve-photo.ts
const WIDTH = /^\d{1,4}$/;
const KEPT_HEADERS = ["content-type", "cache-control", "content-disposition", "x-content-type-options", "vary"];

/** The key for this request, or null when it must not be answered from, or written to, the store. */
export function storeKey(request, url) {
  const v = url.searchParams.get("v");
  if (!v || !FILE_ID.test(v)) return null; // no version: the logo can change under the same address
  const w = url.searchParams.get("w");
  if (w !== null && !WIDTH.test(w)) return null;
  const webp = w !== null && (request.headers.get("accept") ?? "").toLowerCase().includes("image/webp");
  return `logo:1:${url.host}:${v}:${w ?? "orig"}:${webp ? "webp" : "std"}`;
}

export async function readStored(env, key) {
  if (!env.LOGOS || !key) return null;
  try {
    // A key never changes what it holds, so a region may keep it for a day.
    const { value, metadata } = await env.LOGOS.getWithMetadata(key, { type: "arrayBuffer", cacheTtl: 86400 });
    if (!value || !metadata?.headers) return null;
    return new Response(value, { status: 200, headers: metadata.headers });
  } catch (err) {
    console.error(`logo-store read: ${err?.message ?? err}`);
    return null;
  }
}

/**
 * Only an answer the app vouches for as this version of this shelter's logo: the route gives a ?v= that is not the current one
 * five minutes and no `immutable`, and so does serve-photo.ts for an original standing in for a size not made yet.
 */
export function storable(response) {
  const cc = response.headers.get("cache-control") ?? "";
  const maxAge = Number(/(?:^|[\s,])max-age=(\d+)/.exec(cc)?.[1] ?? 0);
  return (
    response.status === 200 &&
    !response.headers.has("set-cookie") &&
    /public/.test(cc) &&
    /immutable/.test(cc) &&
    maxAge >= 86400 &&
    (response.headers.get("content-type") ?? "").startsWith("image/")
  );
}

export async function writeStored(env, key, response) {
  try {
    const headers = {};
    for (const name of KEPT_HEADERS) if (response.headers.has(name)) headers[name] = response.headers.get(name);
    await env.LOGOS.put(key, await response.arrayBuffer(), { metadata: { headers } });
  } catch (err) {
    console.error(`logo-store write: ${err?.message ?? err}`);
  }
}
