import test from "node:test";
import assert from "node:assert/strict";
import { handle } from "./index.mjs";
import { handlePhoto, photoKey, clearLockMemory, LOCK_TTL_MS } from "./photos.mjs";

function fakeCache(map) {
  return { match: async (req) => { const r = map.get(req.url); return r ? r.clone() : undefined; }, put: async (req, res) => { map.set(req.url, res); } };
}
const app = (log) => ({ fetch: async (req) => { log.push(req.url); return new Response("from app", { status: 200 }); } });

test("a stored logo is answered without the app", async () => {
  const stored = new Map([["https://a.example/api/shelter-logo?v=1", new Response("img", { headers: { "cache-control": "public, max-age=86400" } })]]);
  globalThis.caches = { default: fakeCache(stored) };
  const log = [];
  const res = await handle(new Request("https://a.example/api/shelter-logo?v=1"), { APP: app(log) });
  assert.equal(await res.text(), "img");
  assert.equal(res.headers.get("x-lanna-cache"), "HIT");
  assert.deepEqual(log, []);
});

test("another host never reads this host's copy", async () => {
  const stored = new Map([["https://a.example/api/shelter-logo?v=1", new Response("img-a")]]);
  globalThis.caches = { default: fakeCache(stored) };
  const log = [];
  const res = await handle(new Request("https://b.example/api/shelter-logo?v=1"), { APP: app(log) });
  assert.equal(await res.text(), "from app");
  assert.equal(log.length, 1);
});

test("a miss, and anything but a GET of the path, goes to the app", async () => {
  globalThis.caches = { default: fakeCache(new Map()) };
  const log = [];
  await handle(new Request("https://a.example/api/shelter-logo"), { APP: app(log) });
  await handle(new Request("https://a.example/api/shelter-logo", { method: "POST" }), { APP: app(log) });
  assert.equal(log.length, 2);
});

test("WebP and non-WebP callers have separate entries", async () => {
  const stored = new Map([["https://a.example/api/shelter-logo?w=64&__fmt=webp", new Response("webp")]]);
  globalThis.caches = { default: fakeCache(stored) };
  const log = [];
  const plain = await handle(new Request("https://a.example/api/shelter-logo?w=64", { headers: { accept: "image/png" } }), { APP: app(log) });
  assert.equal(await plain.text(), "from app");
  const web = await handle(new Request("https://a.example/api/shelter-logo?w=64", { headers: { accept: "image/webp,*/*" } }), { APP: app(log) });
  assert.equal(await web.text(), "webp");
});

const V = "logoVersionOne_1", V2 = "logoVersionTwo_2";
const IMMUTABLE = "public, max-age=86400, s-maxage=86400, immutable";
function fakeKv(map = new Map()) {
  return {
    map,
    getWithMetadata: async (k) => map.get(k) ?? { value: null, metadata: null },
    put: async (k, value, { metadata }) => { map.set(k, { value, metadata }); },
  };
}
// An app answering each host with its own picture; `current` is the version each host's shelter has now.
function shelterApp(log, current, cacheControl = IMMUTABLE) {
  return {
    fetch: async (req) => {
      log.push(req.url);
      const u = new URL(req.url);
      const now = current[u.host];
      const cc = u.searchParams.get("v") === now ? cacheControl : "public, max-age=300";
      return new Response(`${u.host}:${now}`, { headers: { "content-type": "image/png", "cache-control": cc } });
    },
  };
}
// Each call starts with no edge copy, as a region that has never seen the logo does.
async function ask(env, address) {
  globalThis.caches = { default: fakeCache(new Map()) };
  const waits = [];
  const res = await handle(new Request(address), env, { waitUntil: (p) => waits.push(p) });
  await Promise.all(waits);
  return res;
}

test("a miss is stored, and the next region is answered without the app", async () => {
  const log = [];
  const env = { APP: shelterApp(log, { "a.example": V }), LOGOS: fakeKv() };
  await ask(env, `https://a.example/api/shelter-logo?v=${V}`);
  const res = await ask(env, `https://a.example/api/shelter-logo?v=${V}`);
  assert.equal(await res.text(), `a.example:${V}`);
  assert.equal(res.headers.get("x-lanna-cache"), "STORE");
  assert.equal(res.headers.get("content-type"), "image/png");
  assert.equal(res.headers.get("cache-control"), IMMUTABLE);
  assert.equal(log.length, 1);
});

test("a replaced logo is served at once", async () => {
  const current = { "a.example": V };
  const env = { APP: shelterApp([], current), LOGOS: fakeKv() };
  await ask(env, `https://a.example/api/shelter-logo?v=${V}`);
  current["a.example"] = V2;
  const res = await ask(env, `https://a.example/api/shelter-logo?v=${V2}`);
  assert.equal(await res.text(), `a.example:${V2}`);
});

test("a shelter is never served another's stored logo", async () => {
  const log = [];
  const env = { APP: shelterApp(log, { "a.example": V, "b.example": V2 }), LOGOS: fakeKv() };
  await ask(env, `https://a.example/api/shelter-logo?v=${V}`);
  const res = await ask(env, `https://b.example/api/shelter-logo?v=${V}`);
  assert.equal(await res.text(), `b.example:${V2}`);
  assert.equal(log.length, 2);
  assert.equal(env.LOGOS.map.size, 1); // b asked with a's version: not b's current logo, so not kept
});

test("nothing is stored without a version, or for an answer the app keeps only briefly", async () => {
  const env = { APP: shelterApp([], { "a.example": V }), LOGOS: fakeKv() };
  await ask(env, "https://a.example/api/shelter-logo");
  env.APP = shelterApp([], { "a.example": V }, "public, max-age=300, s-maxage=300, immutable");
  await ask(env, `https://a.example/api/shelter-logo?v=${V}&w=64`);
  env.APP = { fetch: async () => new Response("no", { status: 404 }) };
  await ask(env, `https://a.example/api/shelter-logo?v=${V}`);
  assert.equal(env.LOGOS.map.size, 0);
});

test("made-up parameters share one entry", async () => {
  const log = [];
  const env = { APP: shelterApp(log, { "a.example": V }), LOGOS: fakeKv() };
  await ask(env, `https://a.example/api/shelter-logo?v=${V}`);
  await ask(env, `https://a.example/api/shelter-logo?v=${V}&x=1`);
  assert.equal(log.length, 1);
});

test("a store that fails to read or write still serves the picture", async () => {
  const broken = async () => { throw new Error("KV down"); };
  const env = { APP: shelterApp([], { "a.example": V }), LOGOS: { getWithMetadata: broken, put: broken } };
  const res = await ask(env, `https://a.example/api/shelter-logo?v=${V}`);
  assert.equal(res.status, 200);
  assert.equal(await res.text(), `a.example:${V}`);
});

// Public photos (#phfst t2). The app here answers the lock question and serves a photo with the given cache-control.
const ID = "photoFileId_0001";
const PUBLIC = "public, max-age=86400, s-maxage=86400, immutable";
function photoApp({ lock = { shelter: true, platform: true }, cacheControl = PUBLIC, type = "image/jpeg", headers = {} } = {}) {
  const app = {
    lock,
    photos: 0,
    fetch: async (req) => {
      if (new URL(req.url).pathname === "/api/site-lock") return app.lock ? Response.json(app.lock) : new Response("no", { status: 404 });
      app.photos++;
      return new Response("bytes", { headers: { "content-type": type, "cache-control": cacheControl, ...headers } });
    },
  };
  return app;
}
async function get(env, address, { accept, now } = {}) {
  const waits = [];
  const req = new Request(address, accept ? { headers: { accept } } : {});
  const url = new URL(address);
  const ctx = { waitUntil: (p) => waits.push(p) };
  const res = now ? await handlePhoto(req, env, ctx, photoKey(req, url), url, now) : await handle(req, env, ctx);
  await Promise.all(waits);
  return res;
}
function fresh() {
  const map = new Map();
  globalThis.caches = { default: fakeCache(map) };
  clearLockMemory();
  return map;
}

test("a public photo is saved and served again without the app", async () => {
  for (const path of ["/api/photos/", "/platform/photo/"]) {
    fresh();
    const env = { APP: photoApp() };
    await get(env, `https://a.example${path}${ID}?w=160`);
    const res = await get(env, `https://a.example${path}${ID}?w=160&x=1`);
    assert.equal(res.headers.get("x-lanna-cache"), "HIT");
    assert.equal(env.APP.photos, 1);
  }
});

test("host, size, format and route each have their own copy", async () => {
  const map = fresh();
  const env = { APP: photoApp() };
  await get(env, `https://a.example/api/photos/${ID}?w=160`);
  await get(env, `https://b.example/api/photos/${ID}?w=160`);
  await get(env, `https://a.example/api/photos/${ID}?w=800`);
  await get(env, `https://a.example/api/photos/${ID}?w=160`, { accept: "image/webp" });
  await get(env, `https://a.example/platform/photo/${ID}?w=160`);
  assert.equal(env.APP.photos, 5);
  assert.equal(map.size, 5);
});

test("a private photo, or one with a cookie or not an image, is never saved", async () => {
  for (const opts of [
    { cacheControl: "private, no-store" },
    { cacheControl: "no-store" },
    { cacheControl: "" },
    { headers: { "set-cookie": "sb-x=1" } },
    { type: "application/json" },
  ]) {
    const map = fresh();
    const env = { APP: photoApp(opts) };
    await get(env, `https://a.example/api/photos/${ID}`);
    await get(env, `https://a.example/api/photos/${ID}`);
    assert.equal(map.size, 0, JSON.stringify(opts));
    assert.equal(env.APP.photos, 2);
  }
});

test("a locked site saves nothing, so an Admin's preview is not left for a stranger", async () => {
  for (const [path, lock] of [
    ["/api/photos/", { shelter: false, platform: true }],
    ["/platform/photo/", { shelter: true, platform: false }],
    ["/api/photos/", null], // the app cannot say: locked
    ["/api/photos/", {}],
  ]) {
    const map = fresh();
    const env = { APP: photoApp({ lock }) };
    const res = await get(env, `https://a.example${path}${ID}`);
    assert.equal(res.headers.get("x-lanna-cache"), "BYPASS");
    assert.equal(map.size, 0);
  }
});

test("a photo saved while open is not served once the site locks", async () => {
  for (const [path, kind] of [["/api/photos/", "shelter"], ["/platform/photo/", "platform"]]) {
    fresh();
    const env = { APP: photoApp() };
    const address = `https://a.example${path}${ID}`;
    await get(env, address, { now: 1000 });
    assert.equal((await get(env, address, { now: 2000 })).headers.get("x-lanna-cache"), "HIT");
    env.APP.lock = { shelter: true, platform: true, [kind]: false };
    const res = await get(env, address, { now: 1000 + LOCK_TTL_MS + 1 });
    assert.equal(res.headers.get("x-lanna-cache"), "BYPASS");
    assert.equal(env.APP.photos, 2);
  }
});

test("uploads and other photo paths go straight to the app", async () => {
  const url = (p) => new URL(`https://a.example${p}`);
  assert.equal(photoKey(new Request(url(`/api/photos/${ID}`), { method: "POST" }), url(`/api/photos/${ID}`)), null);
  assert.equal(photoKey(new Request(url("/api/photos/shelter/abc")), url("/api/photos/shelter/abc")), null);
});
