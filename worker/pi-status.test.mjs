import test from "node:test";
import assert from "node:assert/strict";
import { handlePiStatus } from "./pi-status.mjs";

const realFetch = globalThis.fetch;
const stub = (impl) => { globalThis.fetch = impl; };
test.afterEach(() => { globalThis.fetch = realFetch; });
const ask = () => new Request("https://site.example/api/pi-status");
const answer = async (env, now) => (await handlePiStatus(ask(), env, now)).json();
// A new host per test, so the kept answer of one never serves another.
let n = 0;
const env = () => ({ ORIGIN_HOST: `pi${++n}.example`, ORIGIN_KEY: "k" });

test("other paths are not answered here", async () => {
  assert.equal(await handlePiStatus(new Request("https://site.example/adopt"), env()), null);
});

test("with no Pi configured the answer is up, and nothing is asked", async () => {
  stub(async () => assert.fail("no probe"));
  assert.deepEqual(await answer({ ORIGIN_HOST: "" }), { up: true });
});

test("an answering Pi is up, whatever the app says", async () => {
  stub(async () => new Response(null, { status: 500 }));
  assert.deepEqual(await answer(env()), { up: true });
});

for (const status of [502, 530]) {
  test(`${status} is down`, async () => {
    stub(async () => new Response(null, { status }));
    assert.deepEqual(await answer(env()), { up: false });
  });
}

test("a fetch that throws is down", async () => {
  stub(async () => { throw new Error("Network connection lost."); });
  assert.deepEqual(await answer(env()), { up: false });
});

test("the answer is kept briefly, then asked again, so recovery is seen", async () => {
  let status = 530;
  stub(async () => new Response(null, { status }));
  const e = env();
  assert.deepEqual(await answer(e, 1_000), { up: false });
  status = 200;
  assert.deepEqual(await answer(e, 2_000), { up: false });
  assert.deepEqual(await answer(e, 20_000), { up: true });
});
