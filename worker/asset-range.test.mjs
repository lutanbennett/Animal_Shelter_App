import { test } from "node:test";
import assert from "node:assert/strict";
import { parseRange, rangedAsset, RANGED_ASSET_PATH } from "./asset-range.mjs";

const env = { ASSETS: { fetch: async () => new Response("0123456789", { headers: { "content-type": "video/mp4" } }) } };
const get = (range) => rangedAsset(new Request(`https://x.test${RANGED_ASSET_PATH}`, range ? { headers: { range } } : {}), env);

test("parseRange", () => {
  assert.deepEqual(parseRange("bytes=0-1", 10), [0, 1]);
  assert.deepEqual(parseRange("bytes=4-", 10), [4, 9]);
  assert.deepEqual(parseRange("bytes=-3", 10), [7, 9]);
  assert.deepEqual(parseRange("bytes=8-99", 10), [8, 9]);
  assert.equal(parseRange("bytes=10-", 10), "unsatisfiable");
  assert.equal(parseRange("bytes=0-1,3-4", 10), null);
  assert.equal(parseRange(null, 10), null);
});

test("answers the iPhone's first question with 206", async () => {
  const r = await get("bytes=0-1");
  assert.equal(r.status, 206);
  assert.equal(r.headers.get("content-range"), "bytes 0-1/10");
  assert.equal(await r.text(), "01");
});

test("whole file without a range, 416 past the end", async () => {
  const whole = await get();
  assert.equal(whole.status, 200);
  assert.equal(whole.headers.get("accept-ranges"), "bytes");
  assert.equal(await whole.text(), "0123456789");
  assert.equal((await get("bytes=50-")).status, 416);
});
