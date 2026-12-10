import test from "node:test";
import assert from "node:assert/strict";
import { handleTagHost, clearTagHostCache } from "./tag-host.mjs";

const env = { PLATFORM_HOST: "cooperjaidee.org", SUPABASE_URL: "https://x.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "k" };
const ID = "11111111-2222-3333-4444-555555555555";
const ok = async () => new Response(JSON.stringify(ID));
const none = async () => new Response("null");

test("another host is not the tag host's business", async () => {
  assert.equal(await handleTagHost(new Request("https://some-shelter.cooperjaidee.org/e/E1"), env, ok), null);
  assert.equal(await handleTagHost(new Request("https://tg.cooperjaidee.org/1/e/E1"), {}, ok), null);
});

test("an enclosure, a resident and a photo are rewritten and carry the shelter, forced open, number set", async () => {
  clearTagHostCache();
  for (const [from, to] of [["/1/e/E12", "/e/E12"], ["/1/r/R-0042", "/r/R-0042"], ["/1/api/photos/abc?w=400", "/api/photos/abc"]]) {
    const r = await handleTagHost(new Request(`https://tg.cooperjaidee.org${from}`, { headers: { "x-shelter-id": "evil", "x-public-site": "off", "x-tg-number": "9" } }), env, ok);
    assert.equal(new URL(r.url).pathname, to);
    assert.equal(r.headers.get("x-shelter-id"), ID);
    assert.equal(r.headers.get("x-public-site"), "open");
    assert.equal(r.headers.get("x-tg-number"), "1");
  }
});

test("the query string survives", async () => {
  clearTagHostCache();
  const r = await handleTagHost(new Request("https://tg.cooperjaidee.org/1/api/photos/abc?w=400"), env, ok);
  assert.equal(new URL(r.url).search, "?w=400");
});

test("nothing else on the tag host is served: website pages, the sign-in, the API, a bare shelter", async () => {
  clearTagHostCache();
  for (const p of ["/", "/adopt", "/login", "/1", "/1/adopt", "/1/residents/x", "/1/api/other", "/api/photos/abc", "/e/E1", "/1/e/E1/extra"]) {
    const r = await handleTagHost(new Request(`https://tg.cooperjaidee.org${p}`), env, ok);
    assert.equal(r.status, 404, p);
  }
  assert.equal((await handleTagHost(new Request("https://tg.cooperjaidee.org/1/e/E1", { method: "POST" }), env, ok)).status, 404);
});

test("an unknown or archived number, and a failed lookup, are 404 and the failure is not remembered", async () => {
  clearTagHostCache();
  assert.equal((await handleTagHost(new Request("https://tg.cooperjaidee.org/99/e/E1"), env, none)).status, 404);
  clearTagHostCache();
  let calls = 0;
  const bad = async () => (calls++, new Response("no", { status: 500 }));
  await handleTagHost(new Request("https://tg.cooperjaidee.org/2/e/E1"), env, bad);
  await handleTagHost(new Request("https://tg.cooperjaidee.org/2/e/E1"), env, bad);
  assert.equal(calls, 2);
});

test("built files pass through with no shelter", async () => {
  const req = new Request("https://tg.cooperjaidee.org/_next/static/chunk.js");
  assert.equal(await handleTagHost(req, env, ok), req);
});
