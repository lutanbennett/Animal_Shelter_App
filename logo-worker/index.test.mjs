import test from "node:test";
import assert from "node:assert/strict";
import { handle } from "./index.mjs";

function fakeCache(map) {
  return { match: async (req) => { const r = map.get(req.url); return r ? r.clone() : undefined; } };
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
