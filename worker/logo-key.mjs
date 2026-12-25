// The cache key of a shelter logo response (#lgcch). ONE definition, used by the app Worker (serveLogo in worker/index.mjs) and by the
// small logo Worker (logo-worker/index.mjs), so both read and write the same entry in caches.default.
//
// ?w= answers in WebP to a browser that accepts it (serve-photo.ts) and the Cache API takes no notice of Vary, so the format is part of
// the key: a crawler that reads no WebP must not be handed a browser's copy. The host is part of the URL, so a shelter's key is its own:
// no shelter can be handed another's logo.
export function logoCacheKey(request, url) {
  const keyUrl = new URL(url);
  if (url.searchParams.has("w") && (request.headers.get("accept") ?? "").toLowerCase().includes("image/webp")) keyUrl.searchParams.set("__fmt", "webp");
  return new Request(keyUrl.toString(), { method: "GET" });
}
